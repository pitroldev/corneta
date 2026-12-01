"""Verify encoder discovery and local OBS streaming on a disposable macOS Contributor runner."""

import base64
from contextlib import contextmanager, ExitStack
import hashlib
import json
import os
from pathlib import Path
import platform
import plistlib
import secrets
import subprocess
import tempfile

from macos_fanout import check_fanout


OBS_VERSION = "33.0.3"
OBS_IMAGES = {
    "arm64": ("Apple", "92212873b6f84c54285203cac3f846590ac00dfad76b312cf266100ff5edf0c8"),
    "x86_64": ("Intel", "45269723d1265563524cb3d635fe090a0b0e1104e3a2eb02ee5355bd16742903"),
}
STREAMLABS_VERSION = "1.21.6"
STREAMLABS_UPDATES = {
    "arm64": ("-arm64", "v5W9yP+MCI+c1e4SDtYwbMmOgZhgCnhtwW/Fv5k5hk2lN9U+G3RXy8ggAIkC1WZhGyQX5QMVEpaHL2CN1oAQZw=="),
    "x86_64": ("", "pAX/BBvxvQ4acaEXyEt0izZWdhqQlm2JAwAHChoi8m5iIms7che/sPmJ/YH2+ydXXYxNGM+SuKaJ8UCz5OsBkg=="),
}
LSREGISTER = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"


def run(*args, timeout=120, **kwargs):
    return subprocess.run(args, check=True, timeout=timeout, **kwargs)


def download_verified(url, path, digest, expected):
    run("curl", "--fail", "--silent", "--show-error", "--location", "--retry", "3",
        "--proto", "=https", "--proto-redir", "=https", "-o", path, url, timeout=300)
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1 << 20), b""):
            digest.update(chunk)
    if digest.digest() != expected:
        raise RuntimeError(f"Encoder package {digest.name} mismatch for {url}")


@contextmanager
def mounted_obs(work, url, checksum):
    with tempfile.TemporaryDirectory(dir=work) as temp:
        root = Path(temp)
        image = root / "encoder.dmg"
        download_verified(url, image, hashlib.sha256(), bytes.fromhex(checksum))
        mount = root / "mounted"
        mount.mkdir()
        run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, image)
        try:
            (app,) = mount.glob("*.app")
            yield app
        finally:
            run("hdiutil", "detach", mount)


def check_streamlabs(work, target):
    arch = platform.machine()
    suffix, checksum = STREAMLABS_UPDATES[arch]
    url = f"https://slobs-cdn.streamlabs.com/Streamlabs+Desktop-{STREAMLABS_VERSION}{suffix}-mac.zip"
    with tempfile.TemporaryDirectory(dir=work) as temp, ExitStack() as cleanup:
        root = Path(temp)
        archive = root / "streamlabs.zip"
        download_verified(url, archive, hashlib.sha512(), base64.b64decode(checksum, validate=True))
        run("ditto", "-x", "-k", archive, root, timeout=240)
        archive.unlink()
        (app,) = root.glob("*.app")
        run("codesign", "--verify", "--strict", app)
        with (app / "Contents/Info.plist").open("rb") as file:
            info = plistlib.load(file)
        if info["CFBundleIdentifier"] != "com.streamlabs.slobs":
            raise RuntimeError("Unexpected Streamlabs Desktop bundle identifier")
        run("lipo", app / "Contents/MacOS" / info["CFBundleExecutable"], "-verify_arch", arch)
        run(LSREGISTER, "-f", app)
        cleanup.callback(run, LSREGISTER, "-u", app)
        # An unrelated executable named obs must not change which encoder onboarding suggests.
        unrelated = work / "obs"
        run("cc", "-x", "c", "-", "-o", unrelated,
            input=b"#include <unistd.h>\nint main(void) { alarm(300); pause(); return 0; }\n")
        process = subprocess.Popen([unrelated])
        cleanup.callback(process.wait, timeout=5)
        cleanup.callback(process.terminate)
        run("cargo", "test", "--locked", "--manifest-path", "src-tauri/Cargo.toml", "--lib",
            "--", "--ignored", "--exact", "obs_env::tests::streamlabs_discovery", "--nocapture",
            env={**os.environ, "CARGO_TARGET_DIR": str(target), "CORNETA_STREAMLABS_APP": str(app)},
            timeout=240)
        if process.poll() is not None:
            raise RuntimeError("The unrelated process exited before encoder discovery completed")
    print(f"Verified closed Streamlabs Desktop {STREAMLABS_VERSION} discovery on {arch}.", flush=True)


def prepare_hosted_icons(work):
    if platform.machine() != "x86_64" or platform.mac_ver()[0].split(".")[0] != "26":
        return
    source = work / "icon.swift"
    source.write_text(
        "import AppKit\nimport UniformTypeIdentifiers\n"
        "guard let data = NSWorkspace.shared.icon(for: UTType.application).tiffRepresentation, "
        "!data.isEmpty else { exit(1) }\n"
    )
    probe = work / "check-icon"
    run("swiftc", source, "-o", probe)
    try:
        run(probe, timeout=10)
        return
    except subprocess.TimeoutExpired:
        print("Restarting the hosted user's stalled IconServices agent.", flush=True)
    # The Intel VM's virtual GPU lacks a shader slice. See actions/runner-images#14751.
    label = "com.apple.iconservices.iconservicesagent"
    domain = f"gui/{os.getuid()}"
    original = Path("/System/Library/LaunchAgents") / f"{label}.plist"
    with original.open("rb") as stream:
        agent = plistlib.load(stream)
    agent.setdefault("EnvironmentVariables", {})["MTL_ERROR_MODE"] = "nslog"
    fixture = work / original.name
    with fixture.open("wb") as stream:
        plistlib.dump(agent, stream)
    subprocess.run(["launchctl", "bootout", f"{domain}/{label}"], timeout=30)
    run("launchctl", "bootstrap", domain, fixture, timeout=30)
    run(probe, timeout=30)
    print("Verified native icon rendering on the hosted Intel desktop.", flush=True)


def prepare_profile(config, work):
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
    arch, expected = OBS_IMAGES[platform.machine()]
    filename = f"OBS-Studio-{OBS_VERSION}-macOS-{arch}.dmg"
    target = Path(".artifacts/contributor/target").resolve()
    binaries = target / "release/bundle/macos/Corneta Contributor.app/Contents/MacOS"
    config = Path.home() / "Library/Application Support/obs-studio"
    with (
        tempfile.TemporaryDirectory(prefix="corneta-obs-", dir=os.environ["RUNNER_TEMP"]) as temp,
        ExitStack() as cleanup,
    ):
        work = Path(temp).resolve()
        check_streamlabs(work, target)
        app = work / "OBS.app"
        url = f"https://github.com/obsproject/obs-studio/releases/download/{OBS_VERSION}/{filename}"
        with mounted_obs(work, url, expected) as source:
            run("ditto", source, app)
        run("codesign", "--verify", "--deep", "--strict", app)
        run(LSREGISTER, "-f", app)
        cleanup.callback(subprocess.run, [LSREGISTER, "-u", app], timeout=15)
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
        prepare_hosted_icons(work)
        prepare_profile(config, work)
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
            raise
        if not (work / "picture.gray").is_file() or not (work / "audio.pcm").is_file():
            raise RuntimeError("The native OBS test did not decode both media tracks.")
        print(
            f"Verified OBS Studio {OBS_VERSION} discovery, authentication, moving video and audio on {platform.machine()}."
        )
        check_fanout(work, target, binaries)


if __name__ == "__main__":
    main()
