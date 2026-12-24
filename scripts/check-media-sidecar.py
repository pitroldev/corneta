"""Exercise media launcher cancellation and parent exit with synthetic processes."""

import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

def wait_for(check, description):
    deadline = time.monotonic() + 5
    while not check():
        if time.monotonic() >= deadline:
            raise RuntimeError(description)
        time.sleep(0.05)

def exited(pid):
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return True
    return False

def check(launcher, directory, stop_host):
    ready = directory / "ready"
    ready.unlink(missing_ok=True)
    command = [str(launcher), str(ready)]
    if stop_host:
        command = [sys.executable, "-c",
                   "import subprocess, sys; subprocess.run(sys.argv[1:], check=True)", *command]
    with subprocess.Popen(command) as process:
        def started():
            status = process.poll()
            if status is not None:
                raise RuntimeError(f"Synthetic media launcher {launcher.name} exited with status {status}")
            return ready.exists() and ready.read_text().strip().isdigit()

        try:
            wait_for(started, f"Synthetic media process for {launcher.name} did not start")
            pid = int(ready.read_text())
            process.kill()
            process.wait(timeout=5)
            wait_for(lambda: exited(pid), "Media process outlived its launcher or host")
        finally:
            if process.poll() is None:
                process.kill()

def check_libraries(launcher, core):
    """In an AppImage, the tools must load the libva that matches the GPU drivers of the system."""
    core.write_text('#!/bin/sh\nprintf "%s\\n" "$LD_LIBRARY_PATH" "$LD_PRELOAD"\n')
    inherited = "/bundle/usr/lib/:/driver/lib:/bundle-other/lib"

    def libraries(**variables):
        environment = {**os.environ, "LD_LIBRARY_PATH": inherited, **variables}
        environment.pop("LD_PRELOAD", None)
        result = subprocess.run([launcher], env=environment, stdout=subprocess.PIPE, text=True, check=True)
        return result.stdout.splitlines()

    if libraries() != [inherited, ""]:
        raise RuntimeError("The media launcher changed the libraries of an installed package")
    paths, preload = libraries(APPDIR="/bundle")
    if paths != "/driver/lib:/bundle-other/lib":
        raise RuntimeError(f"The media tool still searches the AppImage first: {paths}")
    system = [Path(library) for library in preload.split(":")]
    if [library.name for library in system] != ["libva.so.2", "libva-drm.so.2"] or not all(
        library.is_file() and library.is_relative_to("/usr") for library in system
    ):
        raise RuntimeError(f"The media tool does not load the libva of the system: {preload}")

if __name__ == "__main__":
    machine = os.uname().machine
    if sys.platform == "darwin":
        tool = "ffmpeg"
        architecture = "aarch64" if machine == "arm64" else machine
        target = f"{architecture}-apple-darwin"
    else:
        tool = "corneta-ffmpeg"
        target = f"{machine}-unknown-linux-gnu"
    for suffix in ("", f"-{target}"):
        with tempfile.TemporaryDirectory(prefix="corneta media ") as work:
            directory = Path(work)
            launcher = directory / f"{tool}{suffix}"
            shutil.copy2(sys.argv[1], launcher)
            core = directory / f"{tool}-core{suffix}"
            core.write_text('#!/bin/sh\nprintf "%s\\n" "$$" > "$1"\nexec /bin/sleep 10\n')
            core.chmod(0o755)
            for stop_host in (False, True):
                check(launcher, directory, stop_host)
            if sys.platform == "linux":
                check_libraries(launcher, core)
