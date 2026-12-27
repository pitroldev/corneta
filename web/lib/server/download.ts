import "server-only";

import { DOWNLOAD_PATH, downloadMetadata, RELEASES_URL } from "../download";
import { readBoundedText } from "./bounded-body";

const MANIFEST_URL = `${RELEASES_URL}/download/latest.json`;
const MAX_MANIFEST_BYTES = 65_536;
const MANIFEST_TIMEOUT_MS = 5_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const NATIVE_SIGNED_ASSETS = {
  "darwin-aarch64": "aarch64.app.tar.gz",
  "darwin-x86_64": "x86_64.app.tar.gz",
  "linux-aarch64-appimage": "aarch64.AppImage",
  "linux-aarch64-deb": "aarch64.deb",
  "linux-x86_64-appimage": "x86_64.AppImage",
  "linux-x86_64-deb": "x86_64.deb",
} as const;

type Platform = "windows-x86_64" | keyof typeof NATIVE_SIGNED_ASSETS;

export function isInstallerPlatform(value: string): value is Platform {
  return (
    value === "windows-x86_64" || Object.hasOwn(NATIVE_SIGNED_ASSETS, value)
  );
}

function manifestDownloadUrl(
  manifest: unknown,
  target: Platform,
): string | null {
  if (!isRecord(manifest) || !isRecord(manifest.platforms)) return null;
  const platform = manifest.platforms[target];
  if (!isRecord(platform) || typeof platform.url !== "string") return null;
  if (target !== "windows-x86_64") {
    const version = manifest.version;
    if (
      typeof version !== "string" ||
      !/^\d+\.\d+\.\d+$/.test(version) ||
      typeof platform.signature !== "string" ||
      !platform.signature.trim()
    )
      return null;
    const asset = "Corneta_" + version + "_" + NATIVE_SIGNED_ASSETS[target];
    const url =
      RELEASES_URL.replace(/\/latest$/, "/download/v" + version + "/") + asset;
    return platform.url === url ? url.replace(/\.app\.tar\.gz$/, ".dmg") : null;
  }
  const download = downloadMetadata(platform.url);
  if (!download?.version || download.version !== manifest.version) return null;
  return download.url;
}

async function latestManifest(revalidate = 300): Promise<unknown> {
  try {
    const response = await fetch(MANIFEST_URL, {
      headers: { Accept: "application/json" },
      next: { revalidate },
      signal: AbortSignal.timeout(MANIFEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      return null;
    }
    const body = await readBoundedText(
      response.body,
      MAX_MANIFEST_BYTES,
      MANIFEST_TIMEOUT_MS,
    );
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** The last version without everything that the home page and its film show. */
const LAST_BEHIND = [0, 20, 1];

/** Whether the home page is ahead of the installer it links to. An unknown version counts as yes. */
export async function showsNextVersion(): Promise<boolean> {
  const manifest = await latestManifest(3600);
  const version = isRecord(manifest) ? manifest.version : null;
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version))
    return true;
  const parts = version.split(".").map(Number);
  const at = parts.findIndex((part, i) => part !== LAST_BEHIND[i]);
  return at < 0 || parts[at] < LAST_BEHIND[at];
}

export async function latestInstallerUrl(
  target: Platform = "windows-x86_64",
): Promise<string | null> {
  return manifestDownloadUrl(await latestManifest(), target);
}

export async function latestMacInstallers() {
  const manifest = await latestManifest();
  if (!isRecord(manifest) || !isRecord(manifest.platforms)) return null;
  return {
    arm: manifestDownloadUrl(manifest, "darwin-aarch64"),
    intel: manifestDownloadUrl(manifest, "darwin-x86_64"),
  };
}

export async function latestLinuxInstallers() {
  const manifest = await latestManifest();
  if (!isRecord(manifest) || !isRecord(manifest.platforms)) return null;

  return (["x86_64", "aarch64"] as const).map((architecture) => {
    const deb = `linux-${architecture}-deb` as const;
    const appimage = manifestDownloadUrl(
      manifest,
      `linux-${architecture}-appimage`,
    );
    return {
      architecture,
      deb: manifestDownloadUrl(manifest, deb)
        ? DOWNLOAD_PATH + "?platform=" + deb
        : null,
      appimage: appimage
        ? {
            url: appimage,
            filename: appimage.slice(appimage.lastIndexOf("/") + 1),
          }
        : null,
    };
  });
}
