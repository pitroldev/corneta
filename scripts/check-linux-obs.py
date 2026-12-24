"""Verify real OBS discovery, authentication and loopback media in a new Linux profile."""

import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from obs_fixture import prepare_profile


def main():
    if sys.platform != "linux" or os.geteuid() == 0:
        raise RuntimeError("Use an unprivileged user in a disposable Linux checkout.")
    test, binaries = (Path(arg).resolve(strict=True) for arg in sys.argv[1:])
    version = subprocess.check_output(["obs", "--version"], text=True, timeout=10)
    major = re.search(r"\b(\d+)\.\d+", version)
    if major is None:
        raise RuntimeError("The installed OBS version could not be determined.")
    runner_temp = Path(os.environ.get("RUNNER_TEMP", tempfile.gettempdir())).resolve()
    with tempfile.TemporaryDirectory(prefix="corneta-obs-", dir=runner_temp) as temporary:
        work = Path(temporary)
        home = work / "home"
        config = home / ".config"
        for directory in (home, config, home / ".cache", home / ".local/share"):
            directory.mkdir(parents=True, mode=0o700, exist_ok=True)
        prepare_profile(config / "obs-studio", work, legacy=int(major.group(1)) < 31)
        subprocess.run(
            [
                binaries / "corneta-ffmpeg", "-nostdin", "-v", "error",
                "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=30",
                "-f", "lavfi", "-i", "sine=frequency=660:sample_rate=48000",
                "-t", "3", "-c:v", "libx264", "-pix_fmt", "yuv420p",
                "-c:a", "aac", work / "source.mp4",
            ],
            check=True,
            timeout=30,
        )
        subprocess.run(
            [test, "--ignored", "--exact", "obs::native_integration::authenticated_obs_loopback", "--nocapture"],
            check=True,
            timeout=210,
            env={
                **os.environ,
                "HOME": str(home),
                "XDG_CONFIG_HOME": str(config),
                "XDG_CACHE_HOME": str(home / ".cache"),
                "XDG_DATA_HOME": str(home / ".local/share"),
                "RUNNER_TEMP": str(runner_temp),
                "CORNETA_OBS_FIXTURE": str(work),
                "CORNETA_OBS_TOOLS": str(binaries),
                # An AppImage points programs at itself, and OBS closes at once if it inherits this.
                "APPDIR": str(work / "AppDir"),
                "PYTHONHOME": str(work / "AppDir/usr"),
            },
        )
        if not (work / "picture.gray").is_file() or not (work / "audio.pcm").is_file():
            raise RuntimeError("Both synthetic OBS media tracks must decode.")
        print(f"Verified {version.strip()} discovery, authentication, moving video and audio.")


if __name__ == "__main__":
    main()
