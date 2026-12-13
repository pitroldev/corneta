"""Check icon rendering before using GUI automation on the hosted Intel macOS 26 image."""

import os
from pathlib import Path
import platform
import plistlib
import subprocess
import sys


def prepare_hosted_icons(work):
    if platform.machine() != "x86_64" or platform.mac_ver()[0].split(".")[0] != "26":
        return
    if os.getenv("RUNNER_ENVIRONMENT") != "github-hosted" or os.getenv("CORNETA_CONTRIBUTOR") != "1":
        raise RuntimeError("The icon check requires a disposable hosted macOS Contributor runner.")
    source = work / "icon.swift"
    source.write_text(
        "import AppKit\nimport UniformTypeIdentifiers\n"
        "guard let data = NSWorkspace.shared.icon(for: UTType.application).tiffRepresentation, "
        "!data.isEmpty else { exit(1) }\n"
    )
    probe = work / "check-icon"
    subprocess.run(["swiftc", source, "-o", probe], check=True, timeout=120)
    try:
        subprocess.run([probe], check=True, timeout=10)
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
    subprocess.run(["launchctl", "bootstrap", domain, fixture], check=True, timeout=30)
    subprocess.run([probe], check=True, timeout=30)
    print("Verified native icon rendering on the hosted Intel desktop.", flush=True)


if __name__ == "__main__":
    prepare_hosted_icons(Path(sys.argv[1]))
