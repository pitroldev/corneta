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
        try:
            wait_for(lambda: ready.exists() and ready.read_text().strip().isdigit(),
                     "Synthetic media process did not start")
            pid = int(ready.read_text())
            process.kill()
            process.wait(timeout=5)
            wait_for(lambda: exited(pid), "Media process outlived its launcher or host")
        finally:
            if process.poll() is None:
                process.kill()

if __name__ == "__main__":
    for suffix in ("", f"-{os.uname().machine}-unknown-linux-gnu"):
        with tempfile.TemporaryDirectory(prefix="corneta media ") as work:
            directory = Path(work)
            launcher = directory / f"corneta-ffmpeg{suffix}"
            shutil.copy2(sys.argv[1], launcher)
            core = directory / f"corneta-ffmpeg-core{suffix}"
            core.write_text('#!/bin/sh\nprintf "%s\\n" "$$" > "$1"\nexec /bin/sleep 10\n')
            core.chmod(0o755)
            for stop_host in (False, True):
                check(launcher, directory, stop_host)
