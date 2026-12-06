import "server-only";

import { downloadMetadata, RELEASES_URL } from "../download";
import { readBoundedText } from "./bounded-body";

const MANIFEST_URL = `${RELEASES_URL}/download/latest.json`;
const MAX_MANIFEST_BYTES = 65_536;
const MANIFEST_TIMEOUT_MS = 5_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Platform = "windows-x86_64" | "darwin-aarch64" | "darwin-x86_64";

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
    const archive = "Corneta_" + version + "_" + target.slice("darwin-".length);
    const base =
      RELEASES_URL.replace(/\/latest$/, "/download/v" + version + "/") +
      archive;
    return platform.url === base + ".app.tar.gz" ? base + ".dmg" : null;
  }
  const download = downloadMetadata(platform.url);
  if (!download?.version || download.version !== manifest.version) return null;
  return download.url;
}

async function latestManifest(): Promise<unknown> {
  try {
    const response = await fetch(MANIFEST_URL, {
      headers: { Accept: "application/json" },
      cache: "no-store",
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
