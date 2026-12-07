import hashlib
import re
import subprocess
import sys
from collections import defaultdict
from functools import cache
from pathlib import Path
from urllib.parse import quote
from zipfile import ZIP_DEFLATED, ZipFile


@cache
def build_id(path):
    notes = subprocess.check_output(["readelf", "-n", path], text=True)
    match = re.search(r"Build ID: ([0-9a-f]+)", notes)
    return match[1] if match else None


def installed_libraries():
    fields = "${binary:Package}\t${source:Package}\t${source:Version}\t${Status}\n"
    query = subprocess.check_output(["dpkg-query", "-W", "-f=" + fields], text=True)
    candidates = defaultdict(list)
    for row in query.splitlines():
        binary, source, version, status = row.split("\t")
        manifest = Path("/var/lib/dpkg/info", binary + ".list")
        if status != "install ok installed" or not manifest.is_file():
            continue
        for entry in manifest.read_text().splitlines():
            if entry.startswith(("/lib/", "/usr/lib/", "/usr/libexec/", "/usr/bin/")):
                path = Path(entry)
                candidates[path.name].append((path, binary, source, version))
    return candidates


def inventory(layout, candidates):
    applications = {
        "AppRun.wrapped",
        "usr/bin/corneta",
        "usr/bin/corneta-ffmpeg",
        "usr/bin/corneta-ffmpeg-core",
        "usr/bin/corneta-mediamtx",
        "usr/bin/corneta-mediamtx-core",
    }
    for path in sorted(layout.rglob("*")):
        if path.is_symlink() or not path.is_file():
            continue
        relative = path.relative_to(layout).as_posix()
        with path.open("rb") as stream:
            if stream.read(4) != b"\x7fELF" or relative in applications:
                continue
        observed = build_id(path)
        # linuxdeploy changes ELF headers and RPATHs while preserving build IDs.
        owners = {
            (binary, source, version)
            for candidate, binary, source, version in candidates[path.name]
            if observed and candidate.is_file() and build_id(candidate) == observed
        }
        if len(owners) != 1:
            raise SystemExit(f"Cannot identify one Ubuntu package for {relative}.")
        yield relative, observed, *owners.pop()


def main(layout, image, launcher, runtime_input, output):
    if (layout / "AppRun.wrapped").read_bytes() != launcher.read_bytes():
        raise SystemExit("The AppImage launcher differs from the pinned AppRun.")
    runtime = subprocess.check_output(
        [image, "--appimage-version"], stderr=subprocess.STDOUT, text=True
    ).strip()
    if not re.fullmatch(
        r"AppImage runtime version: https://github\.com/AppImage/type2-runtime/commit/[a-f0-9]{7,40}",
        runtime,
    ):
        raise SystemExit("The AppImage runtime did not report a source commit.")
    files = list(inventory(layout, installed_libraries()))
    if not files:
        raise SystemExit("The AppImage did not contain identifiable Ubuntu libraries.")
    packages = {(binary, source, version) for _, _, binary, source, version in files}
    with ZipFile(output, "x", compression=ZIP_DEFLATED) as notices:
        source_rows = ["Binary package\tSource package\tSource version\tUbuntu source"]
        for binary, source, version in sorted(packages):
            url = "https://launchpad.net/ubuntu/+source/" + source + "/" + quote(version, safe="")
            source_rows.append("\t".join((binary, source, version, url)))
            copyright = Path("/usr/share/doc", binary.split(":")[0], "copyright")
            notices.write(copyright, f"copyright/{binary.replace(':', '_')}.txt")
        notices.writestr("ubuntu-sources.tsv", "\n".join(source_rows) + "\n")
        notices.writestr(
            "packaged-elf.tsv",
            "AppImage path\tBuild ID\tBinary package\tSource package\tSource version\n"
            + "".join("\t".join(row) + "\n" for row in files),
        )
        for license_file in sorted(Path("/usr/share/common-licenses").iterdir()):
            if license_file.is_file():
                notices.write(license_file, "common-licenses/" + license_file.name)
        notices.writestr(
            "README.txt",
            "Ubuntu packages and exact source versions are recorded in ubuntu-sources.tsv.\n"
            "The FFmpeg sources, launcher sources and MediaMTX notices are inside the installer.\n"
            f"{runtime}\n"
            f"Pinned runtime SHA-256: {hashlib.sha256(runtime_input.read_bytes()).hexdigest()}\n"
            "AppRun binary origin: https://github.com/tauri-apps/binary-releases/releases/tag/apprun-old\n"
            f"AppRun SHA-256: {hashlib.sha256(launcher.read_bytes()).hexdigest()}\n",
        )


if __name__ == "__main__":
    if len(sys.argv) != 6:
        raise SystemExit("Usage: linux-appimage-notices.py APPDIR APPIMAGE APPRUN RUNTIME OUTPUT")
    main(*(Path(argument).resolve() for argument in sys.argv[1:]))
