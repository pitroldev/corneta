"""Check Corneta's desktop commands and both RTMP outputs against a disposable OBS fixture."""

from array import array
import base64
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import mimetypes
import os
from pathlib import Path
import platform
import re
import signal
import socket
import subprocess
import tempfile
import time


def terminate(process):
    if process.poll() is None:
        process.kill()
    process.wait(timeout=10)


def stall_obs_reader(app, target):
    # Only suspend the fixture's input worker inside its private process group.
    processes = subprocess.check_output(
        ["ps", "-axww", "-o", "pid=,pgid=,command="], text=True, timeout=5,
    )
    executable = str(target / "debug/ffmpeg-core") + " "
    source = re.compile(
        r" -i rtmp://127\.0\.0\.1:[0-9]+/live/corneta-fixture "
        r"-c copy -flvflags no_duration_filesize -f flv pipe:1$"
    )
    matches = []
    for line in processes.splitlines():
        fields = line.split(None, 2)
        if len(fields) != 3:
            continue
        pid, group, command = fields
        if int(group) == app.pid and command.startswith(executable) and source.search(command):
            matches.append(int(pid))
    if len(matches) != 1 or os.getpgid(matches[0]) != app.pid:
        raise RuntimeError("Expected one OBS input reader owned by the fixture")
    os.kill(matches[0], signal.SIGSTOP)


def quit_during_live(app):
    """The Dock and a logout send this request. Corneta must ask first and stay open without an answer."""
    script = """
import AppKit
func alerts() -> [Int: pid_t] {
    let windows = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? []
    return windows.reduce(into: [:]) { found, window in
        guard window[kCGWindowOwnerName as String] as? String == "UserNotificationCenter",
              let number = window[kCGWindowNumber as String] as? Int,
              let owner = window[kCGWindowOwnerPID as String] as? pid_t else { return }
        found[number] = owner
    }
}
let earlier = alerts()
let app = NSRunningApplication(processIdentifier: pid_t(CommandLine.arguments[1])!)!
guard app.terminate() else { fatalError("macOS did not deliver the quit request") }
for _ in 0..<150 {
    Thread.sleep(forTimeInterval: 0.1)
    guard let alert = alerts().first(where: { earlier[$0.key] == nil }) else { continue }
    // An alert whose process ends counts as cancelled.
    kill(alert.value, SIGTERM)
    exit(0)
}
fatalError("Corneta did not ask before ending the live")
"""
    subprocess.run(["swift", "-e", script, str(app.pid)], check=True, timeout=120)
    time.sleep(2)
    if app.poll() is not None:
        raise RuntimeError(f"Corneta quit during a live without an answer, status {app.poll()}")


class Receiver:
    def __init__(self, ffmpeg, work, port, cleanup):
        directory = Path(cleanup.enter_context(tempfile.TemporaryDirectory(dir=work)))
        self.video = directory / f"{port}.gray"
        self.audio = directory / f"{port}.pcm"
        self.process = subprocess.Popen([
            ffmpeg, "-nostdin", "-y", "-v", "error", "-listen", "1",
            "-probesize", "256k", "-analyzeduration", "1000000",
            "-i", f"rtmp://127.0.0.1:{port}/live/fixture",
            "-map", "0:v:0", "-vf", "scale=32:18,format=gray", "-fps_mode", "passthrough",
            # Preserve FLV milliseconds instead of rounding frames to a guessed frame rate.
            "-enc_time_base:v", "1:1000",
            "-flush_packets", "1", "-f", "rawvideo", self.video,
            "-map", "0:a:0", "-ac", "1", "-ar", "8000", "-flush_packets", "1",
            "-f", "s16le", self.audio,
        ], cwd=work)
        cleanup.callback(terminate, self.process)

    def sample(self, *, live):
        frame = 32 * 18
        video_start = self.video.stat().st_size if self.video.exists() else 0
        audio_start = self.audio.stat().st_size if self.audio.exists() else 0
        deadline = time.monotonic() + 30
        while self.process.poll() is None and time.monotonic() < deadline:
            if self.video.exists() and self.audio.exists():
                # Read only complete, newly received frames and samples from this phase.
                v_end = self.video.stat().st_size // frame * frame
                a_end = self.audio.stat().st_size // 2 * 2
                if v_end - video_start >= 30 * frame and a_end - audio_start >= 16000:
                    with self.video.open("rb") as video, self.audio.open("rb") as audio:
                        video.seek(v_end - 30 * frame)
                        frames = video.read(30 * frame)
                        audio.seek(a_end - 16000)
                        samples = array("h", audio.read(16000))
                    moving = any(frames[i:i + frame] != frames[:frame]
                                 for i in range(frame, len(frames), frame))
                    peak = max(abs(value) for value in samples)
                    if (live and moving and peak > 100) or (not live and peak < 100):
                        return
            time.sleep(0.1)
        raise RuntimeError(f"No fresh {'moving video and tone' if live else 'standby video and silence'} "
                           f"at {self.video.stem}, receiver status {self.process.poll()}")


def check_fanout(work, target, binaries):
    if (platform.system() != "Darwin" or os.getenv("RUNNER_ENVIRONMENT") != "github-hosted"
            or os.getenv("CORNETA_CONTRIBUTOR") != "1"
            or work.parent != Path(os.environ["RUNNER_TEMP"]).resolve()):
        raise RuntimeError("Fan-out checks require the isolated hosted OBS fixture")
    script = Path(__file__).with_name("fixtures").joinpath("macos-fanout.js").read_bytes()
    phases = iter(("disconnect", "reconnect", "standby", "restored",
                   "stall-reader", "standby", "manual", "restored", "quit", "restored", "stopped",
                   "rehearsed", "panels", "background"))
    assets = Path("dist/assets").resolve(strict=True)
    legal = re.search(r'LEGAL_ACCEPT_VERSION = "([\d-]+)"', Path("src/lib/legal.ts").read_text()).group(1)
    page = (assets.parent / "index.html").read_text().replace(
        "</head>", f'<script src="/rehearsal.js" data-version="{legal}"></script></head>'
    ).encode()
    rehearsal = Path(__file__).with_name("fixtures").joinpath("macos-rehearsal.js").read_bytes()
    complete = False
    failure = None
    with ExitStack() as cleanup:
        cleanup.enter_context(socket.create_server(("127.0.0.1", 19383)))
        healthy = Receiver(binaries / "ffmpeg", work, 19381, cleanup)
        interrupted = Receiver(binaries / "ffmpeg", work, 19382, cleanup)

        def check_phase(name):
            nonlocal interrupted, complete
            if name != next(phases, None):
                raise RuntimeError(f"Unexpected fixture phase {name}")
            print(f"Checking fan-out phase {name}", flush=True)
            if name == "disconnect":
                healthy.sample(live=True)
                interrupted.sample(live=True)
                terminate(interrupted.process)
            elif name == "reconnect":
                healthy.sample(live=True)
                interrupted = Receiver(binaries / "ffmpeg", work, 19382, cleanup)
            elif name == "stall-reader":
                stall_obs_reader(app, target)
            elif name == "quit":
                quit_during_live(app)
            elif name in ("standby", "manual", "restored"):
                healthy.sample(live=name == "restored")
                interrupted.sample(live=name == "restored")
            elif name == "stopped":
                for receiver in (healthy, interrupted):
                    receiver.process.wait(timeout=12)
            elif name == "panels":
                expected = ["save corneta-diagnostico", "save corneta-config", "open",
                            "save corneta-report", "save corneta-diagnostico"]
                log = work / "observed-panels.txt"
                deadline = time.monotonic() + 15
                while not log.is_file() or log.read_text().splitlines() != expected:
                    if time.monotonic() >= deadline:
                        observed = log.read_text().splitlines() if log.is_file() else []
                        raise RuntimeError(f"Unexpected native file panels: {observed}")
                    time.sleep(0.1)
            elif name == "background":
                complete = True

        class Fixture(BaseHTTPRequestHandler):
            timeout = 10

            def reply(self, status, body, content_type="text/plain"):
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self):
                if self.path == "/":
                    self.reply(200, b'<!doctype html><title>Corneta fixture</title>'
                               b'<script defer src="/fixture.js"></script>', "text/html")
                elif self.path == "/fixture.js":
                    self.reply(200, script, "text/javascript")
                elif self.path == "/rehearsal.html":
                    self.reply(200, page, "text/html; charset=utf-8")
                elif self.path == "/rehearsal.js":
                    self.reply(200, rehearsal, "text/javascript; charset=utf-8")
                elif self.path.startswith("/assets/"):
                    file = (assets / self.path.removeprefix("/assets/")).resolve()
                    if file.is_relative_to(assets) and file.is_file():
                        self.reply(200, file.read_bytes(), mimetypes.guess_type(file.name)[0] or "application/octet-stream")
                    else:
                        self.reply(404, b"Unknown application asset")
                else:
                    self.reply(404, b"Unknown fixture resource")

            def do_POST(self):
                nonlocal failure
                try:
                    if self.headers.get("Origin") != origin:
                        self.reply(403, b"Unexpected fixture origin")
                        return
                    if self.path == "/failed":
                        n = min(int(self.headers.get("Content-Length", 0)), 1024)
                        raise RuntimeError(self.rfile.read(n).decode(errors="replace"))
                    if self.path == "/preview":
                        size = int(self.headers.get("Content-Length", 0))
                        if not 0 < size < 1_000_000:
                            raise ValueError("Unexpected fixture preview size")
                        jpeg = base64.b64decode(self.rfile.read(size), validate=True)
                        # Hosted WebKit can decode the image even when its virtual GPU cannot read canvas pixels.
                        result = subprocess.run(
                            [binaries / "ffmpeg", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg",
                             "-i", "pipe:0", "-frames:v", "1", "-vf", "scale=32:18",
                             "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"],
                            input=jpeg, stdout=subprocess.PIPE, check=True, timeout=10,
                        )
                        red = result.stdout[::3]
                        if len(result.stdout) != 32 * 18 * 3 or max(red) - min(red) < 80:
                            raise RuntimeError("Expected the synthetic color pattern in the decoded JPEG")
                    else:
                        check_phase(self.path.removeprefix("/"))
                    self.reply(200, b"OK")
                except Exception as error:
                    failure = error
                    self.reply(500, b"Fixture failed")

        server = cleanup.enter_context(HTTPServer(("127.0.0.1", 0), Fixture))
        origin = f"http://127.0.0.1:{server.server_port}"
        config = json.loads(Path("src-tauri/tauri.contributor.conf.json").read_text())
        config["identifier"] += ".fanout"
        config["build"]["devUrl"] = origin
        config["app"] = {"withGlobalTauri": True}
        env = {**os.environ, "CARGO_TARGET_DIR": str(target), "TAURI_CONFIG": json.dumps(config)}
        observer = work / "file-panels.o"
        subprocess.run(["xcrun", "clang", "-fobjc-arc", "-c",
                        Path(__file__).with_name("fixtures") / "macos-file-panels.m", "-o", observer],
                       check=True, timeout=60)
        subprocess.run(["cargo", "rustc", "--locked", "--manifest-path", "src-tauri/Cargo.toml",
                        "--bin", "corneta", "--", "-C", f"link-arg={observer}"],
                       env=env, check=True, timeout=900)
        app = subprocess.Popen([target / "debug/corneta"], cwd=work, env=env, start_new_session=True)
        cleanup.callback(terminate, app)
        server.timeout = 0.5
        deadline = time.monotonic() + 480
        while not complete and failure is None and app.poll() is None and time.monotonic() < deadline:
            server.handle_request()
        if failure is not None:
            raise failure
        if not complete:
            raise RuntimeError(f"Fan-out check did not finish, desktop status {app.poll()}")
        print("Both local outputs recovered video and audio, and closed on session stop.", flush=True)
