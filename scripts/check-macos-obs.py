"""Exercise an official OBS build on a disposable macOS Contributor runner."""

from contextlib import ExitStack
import hashlib
import json
import os
from pathlib import Path
import platform
import secrets
import subprocess
import tempfile


OBS_VERSION = "33.0.3"
IMAGES = {
    "arm64": ("Apple", "92212873b6f84c54285203cac3f846590ac00dfad76b312cf266100ff5edf0c8"),
    "x86_64": ("Intel", "45269723d1265563524cb3d635fe090a0b0e1104e3a2eb02ee5355bd16742903"),
}


def run(*args, timeout=120, **kwargs):
    return subprocess.run(args, check=True, timeout=timeout, **kwargs)


def needs_menu_bar_start():
    if platform.machine() != "x86_64" or platform.mac_ver()[0].split(".")[0] != "26":
        return False
    # Qt waits synchronously for IconServices when the Intel guest first presents its window.
    try:
        run("open", "-g", "-a", "Finder", timeout=10)
        run(
            "swift",
            "-e",
            """
import AppKit
import UniformTypeIdentifiers
guard NSWorkspace.shared.icon(for: UTType.application).size.width > 0 else { exit(1) }
""",
            timeout=15,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        print(
            "Hosted IconServices unavailable; starting the OBS fixture in the menu bar.", flush=True
        )
        return True
    print("Hosted IconServices responded; using the default OBS window.", flush=True)
    return False


def prepare_profile(config, work, menu_bar):
    user_root = work / "OBS user settings"
    profile_root = work / "OBS profiles"
    user = user_root / "obs-studio"
    profile = profile_root / "obs-studio/basic/profiles/Corneta"
    scenes = config / "basic/scenes"
    websocket = config / "plugin_config/obs-websocket"
    for directory in (user, profile, scenes, websocket):
        directory.mkdir(parents=True)
    (config / "global.ini").write_text(
        "[General]\nEnableAutoUpdates=false\nMacOSPermissionsDialogLastShown=1\n"
        f"[Locations]\nConfiguration={user_root}\nProfiles={profile_root}\n"
    )
    (user / "user.ini").write_text(
        "[General]\nFirstRun=true\n[Basic]\nProfile=Corneta\nProfileDir=Corneta\n"
        "SceneCollection=Corneta fixture\nSceneCollectionFile=Corneta\n"
        f"[BasicWindow]\nSysTrayEnabled=true\nSysTrayWhenStarted={'true' if menu_bar else 'false'}\n"
    )
    (profile / "basic.ini").write_text(
        "[General]\nName=Corneta\n[Video]\nBaseCX=320\nBaseCY=180\nOutputCX=320\nOutputCY=180\n"
        "FPSType=0\nFPSCommon=30\n[Output]\nMode=Simple\n[SimpleOutput]\nStreamEncoder=x264\nVBitrate=800\n"
    )
    (websocket / "config.json").write_text(
        json.dumps(
            {
                "first_load": False,
                "server_enabled": True,
                "alerts_enabled": False,
                "auth_required": True,
                "server_port": 17455,
                "server_password": secrets.token_urlsafe(24),
            }
        )
    )
    scene = "Corneta fixture"
    media = "Synthetic video and tone"
    (scenes / "Corneta.json").write_text(
        json.dumps(
            {
                "name": scene,
                "current_scene": scene,
                "current_program_scene": scene,
                "scene_order": [{"name": scene}],
                "sources": [
                    {
                        "name": media,
                        "id": "ffmpeg_source",
                        "settings": {
                            "is_local_file": True,
                            "local_file": str(work / "source.mp4"),
                            "looping": True,
                            "hw_decode": False,
                        },
                        "mixers": 1,
                        "volume": 1.0,
                    },
                    {
                        "name": scene,
                        "id": "scene",
                        "settings": {
                            "id_counter": 1,
                            "items": [
                                {"name": media, "id": 1, "visible": True, "scale": {"x": 1, "y": 1}}
                            ],
                        },
                    },
                ],
            }
        )
    )


def main():
    if (
        platform.system() != "Darwin"
        or os.getenv("RUNNER_ENVIRONMENT") != "github-hosted"
        or os.getenv("CORNETA_CONTRIBUTOR") != "1"
    ):
        raise RuntimeError("OBS integration requires a disposable hosted macOS Contributor runner.")
    arch, expected = IMAGES[platform.machine()]
    filename = f"OBS-Studio-{OBS_VERSION}-macOS-{arch}.dmg"
    target = Path(".artifacts/contributor/target").resolve()
    binaries = Path(
        os.getenv(
            "CORNETA_OBS_TOOLS",
            target / "release/bundle/macos/Corneta Contributor.app/Contents/MacOS",
        )
    )
    config = Path.home() / "Library/Application Support/obs-studio"
    with (
        tempfile.TemporaryDirectory(prefix="corneta-obs-", dir=os.environ["RUNNER_TEMP"]) as temp,
        ExitStack() as cleanup,
    ):
        work = Path(temp).resolve()
        image = work / filename
        run(
            "curl",
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--retry",
            "3",
            "--proto",
            "=https",
            "--proto-redir",
            "=https",
            "-o",
            image,
            f"https://github.com/obsproject/obs-studio/releases/download/{OBS_VERSION}/{filename}",
            timeout=300,
        )
        digest = hashlib.sha256()
        with image.open("rb") as file:
            for chunk in iter(lambda: file.read(1 << 20), b""):
                digest.update(chunk)
        if digest.hexdigest() != expected:
            raise RuntimeError("OBS disk image SHA-256 mismatch")
        mount = work / "mounted"
        mount.mkdir()
        run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, image)
        app = work / "OBS.app"
        try:
            (source,) = mount.glob("*.app")
            run("ditto", source, app)
        finally:
            run("hdiutil", "detach", mount)
        run("codesign", "--verify", "--deep", "--strict", app)
        register = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
        run(register, "-f", app)
        cleanup.callback(subprocess.run, [register, "-u", app], timeout=15)
        run(
            "swift",
            "-e",
            """
import AppKit
let url = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL
let id = "com.obsproject.obs-studio"
guard NSRunningApplication.runningApplications(withBundleIdentifier: id).isEmpty,
      NSWorkspace.shared.urlForApplication(withBundleIdentifier: id)?.standardizedFileURL.path == url.path
else { exit(1) }
""",
            app,
        )
        isolated_config = work / "obs-config"
        isolated_config.mkdir(mode=0o700)
        config.symlink_to(isolated_config, target_is_directory=True)
        cleanup.callback(config.unlink)
        prepare_profile(config, work, needs_menu_bar_start())
        cleanup.callback(
            run,
            "swift",
            "-e",
            """
import AppKit
import Darwin
let path = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL.path
for app in NSRunningApplication.runningApplications(withBundleIdentifier: "com.obsproject.obs-studio")
where app.bundleURL?.standardizedFileURL.path == path {
    let pid = app.processIdentifier
    func stillRunning() -> Bool {
        return !app.isTerminated && (Darwin.kill(pid, 0) == 0 || errno != ESRCH)
    }
    func waitForExit(_ seconds: TimeInterval) {
        let deadline = ProcessInfo.processInfo.systemUptime + seconds
        while stillRunning() && ProcessInfo.processInfo.systemUptime < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
        }
    }
    app.terminate()
    waitForExit(8)
    if stillRunning(), NSRunningApplication(processIdentifier: pid)?.bundleURL?.standardizedFileURL.path == path {
        Darwin.kill(pid, SIGKILL)
        waitForExit(5)
    }
    guard !stillRunning() else { exit(1) }
}
""",
            app,
            timeout=30,
        )
        run(
            binaries / "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=320x180:rate=30",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=660:sample_rate=48000",
            "-t",
            "3",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            work / "source.mp4",
        )
        try:
            run(
                "cargo",
                "test",
                "--locked",
                "--manifest-path",
                "src-tauri/Cargo.toml",
                "--lib",
                "--",
                "--ignored",
                "--exact",
                "obs::macos_integration::authenticated_obs_loopback",
                "--nocapture",
                env={
                    **os.environ,
                    "CARGO_TARGET_DIR": str(target),
                    "CORNETA_OBS_TOOLS": str(binaries),
                    "CORNETA_OBS_FIXTURE": str(work),
                },
                timeout=240,
            )
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            for log in (config / "logs").glob("*.txt"):
                for line in log.read_text(errors="replace").splitlines()[-180:]:
                    if not any(
                        word in line.lower() for word in ("password", "token", "stream key")
                    ):
                        print(line, flush=True)
            pid = subprocess.run(
                [
                    "swift",
                    "-e",
                    """
import AppKit
import CoreGraphics
let path = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL.path
for app in NSRunningApplication.runningApplications(withBundleIdentifier: "com.obsproject.obs-studio")
where app.bundleURL?.standardizedFileURL.path == path {
    print(app.processIdentifier)
    let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)
    for window in windows as? [[String: Any]] ?? [] where window[kCGWindowOwnerPID as String] as? pid_t == app.processIdentifier {
        let title = window[kCGWindowName as String] ?? "untitled"
        FileHandle.standardError.write(Data(("OBS window: " + String(describing: title) + "\\n").utf8))
    }
}
""",
                    app,
                ],
                text=True,
                stdout=subprocess.PIPE,
                timeout=30,
            ).stdout.strip()
            if pid.isdigit():
                stack = work / "obs-sample.txt"
                subprocess.run(["/usr/bin/sample", pid, "1", "-file", stack], timeout=20)
                if stack.is_file():
                    data = stack.read_text(errors="replace")
                    print(data[:17000], flush=True)
            raise
        if not (work / "picture.gray").is_file() or not (work / "audio.pcm").is_file():
            raise RuntimeError("The native OBS test did not decode both media tracks.")
        print(
            f"Verified OBS Studio {OBS_VERSION} discovery, authentication, moving video and audio on {platform.machine()}."
        )


if __name__ == "__main__":
    main()
