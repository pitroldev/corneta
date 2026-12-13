import type { Locale } from "./i18n/locale";

export const DOWNLOAD_PATH = "/download";

export const macDownloadPagePath = (locale: Locale) =>
  "/" + locale + DOWNLOAD_PATH + "/mac";
export const linuxDownloadPagePath = (locale: Locale) =>
  "/" + locale + DOWNLOAD_PATH + "/linux";
export const MAC_ARM_DOWNLOAD_PATH = DOWNLOAD_PATH + "?platform=darwin-aarch64";
export const MAC_INTEL_DOWNLOAD_PATH =
  DOWNLOAD_PATH + "?platform=darwin-x86_64";

export function isDesktopMac(
  browser: Pick<Navigator, "platform" | "userAgent" | "maxTouchPoints">,
) {
  // iPadOS can report the same Macintosh user agent and MacIntel platform as a Mac.
  return (
    browser.maxTouchPoints < 2 &&
    !/iPhone|iPad|iPod|Android/i.test(browser.userAgent) &&
    (/^Mac/i.test(browser.platform) || /Macintosh/i.test(browser.userAgent))
  );
}
export function isDesktopLinux(
  browser: Pick<Navigator, "platform" | "userAgent">,
) {
  return (
    !/Android|CrOS|Mobile/i.test(browser.userAgent) &&
    (/^Linux/i.test(browser.platform) || /\bLinux\b/i.test(browser.userAgent))
  );
}

export const MICROSOFT_STORE_URL =
  "https://apps.microsoft.com/detail/9P1Q28Q6Q6TD";
export const RELEASES_URL =
  "https://github.com/pitroldev/corneta/releases/latest";

// Only official release assets can become download redirects.
export function downloadMetadata(value: string | undefined) {
  try {
    const url = new URL(value?.trim() ?? "");
    if (
      url.origin !== "https://github.com" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    const match =
      /^\/pitroldev\/corneta\/releases\/(?:download\/v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)|latest\/download)\/[A-Za-z0-9._-]+\.exe$/.exec(
        url.pathname,
      );
    if (!match) return null;
    return { url: url.toString(), version: match[1] ?? null };
  } catch {
    return null;
  }
}
