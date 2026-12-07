"""Rehearse two signed Linux releases using only a loopback HTTPS feed."""

import functools
from hashlib import file_digest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import signal
import ssl
import subprocess
import sys
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

OLD = "0.91.101"
NEW = "0.91.102"
WRONG = "0.91.103"
FEED = "https://127.0.0.1:19443"
DRIVER_URL = "http://127.0.0.1:19741"
EXTENSIONS = {"appimage": "AppImage", "deb": "deb"}


def wait_for(check, message, seconds=45):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            value = check()
            if value:
                return value
        except (URLError, FileNotFoundError):
            pass
        time.sleep(0.25)
    raise RuntimeError(message)


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def package(work, arch, version, kind):
    return work / version / "linux-distribution" / f"Corneta_{version}_{arch}.{EXTENSIONS[kind]}"


def fixture_processes(profile):
    field = f"XDG_CONFIG_HOME={profile}".encode()
    for process in Path("/proc").iterdir():
        if not process.name.isdigit():
            continue
        try:
            if process.stat().st_uid != os.getuid():
                continue
            if Path(os.readlink(process / "exe")).name != "corneta":
                continue
            if field in (process / "environ").read_bytes().split(b"\0"):
                yield int(process.name)
        except OSError:
            pass


def driver_request(path, data=None, method=None):
    request = Request(
        DRIVER_URL + path,
        method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=15) as response:
            return json.load(response)["value"]
    except HTTPError as error:
        raise RuntimeError(error.read().decode()) from error


def check_session(work, arch, kind, expected_version, binary):
    profile = Path(os.environ["XDG_CONFIG_HOME"])
    config = profile / "br.com.pitroldev.corneta/config.json"
    artifact = package(work, arch, NEW, kind)
    reject = expected_version == WRONG

    def installed():
        if kind == "appimage":
            return digest(binary)
        return subprocess.check_output(
            ["dpkg-query", "-W", "-f=${Version}|${Status}", "corneta"], text=True
        )

    def expected(version):
        if kind == "appimage":
            return digest(package(work, arch, version, kind))
        return f"{version}|install ok installed"

    before = installed()
    assert before == expected(OLD), "The existing fixture installation had the wrong version."
    driver = subprocess.Popen(["WebKitWebDriver", "--host=127.0.0.1", "--port=19741"])
    session = None
    try:
        wait_for(lambda: driver_request("/status"), "The WebKit driver did not start.")
        browser = driver_request("/session", {"capabilities": {"alwaysMatch": {
            "webkitgtk:browserOptions": {"binary": str(binary), "args": []},
        }}})
        session = f"/session/{browser['sessionId']}"

        def evaluate(script):
            return driver_request(session + "/execute/sync", {"script": script, "args": []})

        def displayed(text):
            return evaluate(f"return document.body?.innerText.includes({json.dumps(text)})")

        banner = f"Corneta {expected_version} is out"
        wait_for(lambda: displayed("Skip setup") or displayed(banner), "Corneta did not open.")
        if displayed("Skip setup"):
            button = driver_request(session + "/element", {
                "using": "xpath", "value": "//button[normalize-space(.)='Skip setup']",
            })
            element = next(iter(button.values()))
            driver_request(session + f"/element/{element}/click", {})
            wait_for(lambda: not displayed("Skip setup"), "First-run setup did not close.")

        saved = driver_request(session + "/execute/async", {"args": [], "script": """
            const done = arguments[arguments.length - 1];
            const invoke = window.__TAURI_INTERNALS__.invoke;
            invoke("get_config").then(config => {
                config.settings.theme = "light";
                return invoke("save_config", {config});
            }).then(config => done(config.settings.theme), error => done(String(error)));
        """})
        assert saved == "light", saved
        assert json.loads(config.read_text())["settings"]["theme"] == "light"
        wait_for(lambda: displayed(banner), f"The update notice did not show {expected_version}.")

        current = set(fixture_processes(profile))
        assert current, "Could not identify the running fixture process."
        assert evaluate("""
            const button = [...document.querySelectorAll("button")].find(
              element => element.textContent.trim() === "Update now");
            if (!button || button.disabled) return false;
            button.click();
            return true;
        """), "The update action was unavailable."
        if reject:
            wait_for(lambda: displayed("Couldn't install it"), "The mismatched update was not rejected.")
            assert installed() == before
            assert set(fixture_processes(profile)) == current
            print(f"{kind}: kept the old version after a signed version mismatch.", flush=True)
        else:
            candidate = expected(NEW)
            wait_for(lambda: installed() == candidate, f"Could not install {artifact.name}.", 120)
            wait_for(lambda: set(fixture_processes(profile)) - current, "Corneta did not restart.")
            assert json.loads(config.read_text())["settings"]["theme"] == "light"
            print(f"{kind}: upgraded from {OLD} to {NEW}, restarted and kept the fixture setting.", flush=True)
    finally:
        if session:
            try:
                driver_request(session, method="DELETE")
            except (URLError, RuntimeError, TimeoutError):
                pass
        driver.terminate()
        driver.wait(timeout=10)
        for process in fixture_processes(profile):
            try:
                os.kill(process, signal.SIGTERM)
            except ProcessLookupError:
                pass


def rehearse(work, arch):
    served = work / NEW / "linux-distribution"
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(work / "server.crt", work / "server.key")
    handler = functools.partial(SimpleHTTPRequestHandler, directory=served)
    with ThreadingHTTPServer(("127.0.0.1", 19443), handler) as server:
        server.socket = tls.wrap_socket(server.socket, server_side=True)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            platforms = {}
            for kind in EXTENSIONS:
                asset = package(work, arch, NEW, kind)
                signature = asset.with_suffix(asset.suffix + ".sig").read_text().strip()
                platforms[f"linux-{arch}-{kind}"] = {"url": f"{FEED}/{asset.name}", "signature": signature}
            for kind, version in (("appimage", WRONG), ("appimage", NEW), ("deb", NEW)):
                (served / "latest.json").write_text(
                    json.dumps({"version": version, "platforms": platforms}) + "\n"
                )
                profile = work / f"{kind}-{version}"
                profile.mkdir(mode=0o700)
                runtime = profile / "run"
                runtime.mkdir(mode=0o700)
                binary = Path("/usr/bin/corneta")
                if kind == "appimage":
                    binary = profile / "Corneta.AppImage"
                    shutil.copy2(package(work, arch, OLD, kind), binary)
                environment = {
                    **os.environ, "HOME": str(profile), "TMPDIR": str(profile),
                    "XDG_DATA_HOME": str(profile / "data"),
                    "XDG_CONFIG_HOME": str(profile / "config"),
                    "XDG_CACHE_HOME": str(profile / "cache"),
                    "XDG_RUNTIME_DIR": str(runtime),
                    "APPIMAGE_EXTRACT_AND_RUN": "1", "TAURI_WEBVIEW_AUTOMATION": "true",
                    "GDK_BACKEND": "x11", "LIBGL_ALWAYS_SOFTWARE": "1",
                    "SSL_CERT_FILE": str(work / "ca.crt"), "NO_PROXY": "127.0.0.1",
                    "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8",
                }
                subprocess.run(
                    ["dbus-run-session", "--", "xvfb-run", "-a", sys.executable, __file__,
                     str(work), arch, kind, version, str(binary)],
                    env=environment, check=True, timeout=230,
                )
        finally:
            server.shutdown()


if __name__ == "__main__":
    work = Path(sys.argv[1]).resolve(strict=True)
    arch = sys.argv[2]
    if len(sys.argv) == 3:
        rehearse(work, arch)
    else:
        check_session(work, arch, sys.argv[3], sys.argv[4], Path(sys.argv[5]))
