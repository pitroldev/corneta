import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET } from "../../app/download/route";
import { RELEASES_URL } from "../download";
import {
  latestLinuxInstallers,
  latestMacInstallers,
  showsNextVersion,
} from "./download";

const installerUrl =
  "https://github.com/pitroldev/corneta/releases/download/v0.8.1/Corneta_0.8.1_x64-setup.exe";
const manifest = {
  version: "0.8.1",
  platforms: { "windows-x86_64": { url: installerUrl, signature: "test" } },
};
const fetcher = vi.fn<typeof fetch>();

beforeEach(() => {
  fetcher.mockReset();
  fetcher.mockImplementation(async () => Response.json(manifest));
  vi.stubGlobal("fetch", fetcher);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

async function expectFallback() {
  const response = await GET();
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe(RELEASES_URL);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.text()).toBe("");
}

describe("home page ahead of the published version", () => {
  it.each([
    ["0.8.1", true],
    ["0.20.0", true],
    ["0.20.1", true],
    ["0.20.2", false],
    ["0.21.0", false],
    ["1.0.0", false],
    ["0.21.0-beta.1", true],
    [null, true],
  ])("reads version %s as behind: %s", async (version, behind) => {
    fetcher.mockResolvedValueOnce(Response.json({ ...manifest, version }));
    expect(await showsNextVersion()).toBe(behind);
  });

  it("keeps the notice when the version cannot be read", async () => {
    fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect(await showsNextVersion()).toBe(true);
    fetcher.mockRejectedValueOnce(new TypeError("Network unavailable"));
    expect(await showsNextVersion()).toBe(true);
  });
});

describe("latest Mac installers", () => {
  it("returns both Mac architectures as unavailable for a Windows-only release", async () => {
    expect(await latestMacInstallers()).toEqual({ arm: null, intel: null });
  });

  it("resolves supported architectures from the same validated manifest", async () => {
    const arm = installerUrl.replace("x64-setup.exe", "aarch64");
    const intel = installerUrl.replace("x64-setup.exe", "x86_64");
    fetcher.mockResolvedValueOnce(
      Response.json({
        ...manifest,
        platforms: {
          ...manifest.platforms,
          "darwin-aarch64": { url: arm + ".app.tar.gz", signature: "fixture" },
          "darwin-x86_64": { url: intel + ".app.tar.gz", signature: "" },
        },
      }),
    );
    expect(await latestMacInstallers()).toEqual({
      arm: arm + ".dmg",
      intel: null,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("distinguishes an unavailable manifest from a Windows-only release", async () => {
    fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect(await latestMacInstallers()).toBeNull();
  });
});

describe("latest Linux installers", () => {
  it("exposes only the packages available for each architecture", async () => {
    fetcher.mockResolvedValueOnce(
      Response.json({
        ...manifest,
        platforms: {
          ...manifest.platforms,
          "linux-x86_64-deb": {
            url: installerUrl.replace("x64-setup.exe", "x86_64.deb"),
            signature: "fixture",
          },
          "linux-x86_64-appimage": {
            url: installerUrl.replace("x64-setup.exe", "aarch64.AppImage"),
            signature: "fixture",
          },
          "linux-aarch64-appimage": {
            url: installerUrl.replace("x64-setup.exe", "aarch64.AppImage"),
            signature: "fixture",
          },
        },
      }),
    );
    expect(await latestLinuxInstallers()).toEqual([
      {
        architecture: "x86_64",
        deb: "/download?platform=linux-x86_64-deb",
        appimage: null,
      },
      {
        architecture: "aarch64",
        deb: null,
        appimage: {
          url: installerUrl.replace("x64-setup.exe", "aarch64.AppImage"),
          filename: `Corneta_${manifest.version}_aarch64.AppImage`,
        },
      },
    ]);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("distinguishes an unavailable manifest from a Windows-only release", async () => {
    expect(await latestLinuxInstallers()).toEqual([
      { architecture: "x86_64", deb: null, appimage: null },
      { architecture: "aarch64", deb: null, appimage: null },
    ]);
    fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect(await latestLinuxInstallers()).toBeNull();
  });
});

describe("stable installer download redirect", () => {
  it("uses the exact published installer without downloading or proxying it", async () => {
    const response = await GET();
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(installerUrl);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    );
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(await response.text()).toBe("");
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(
      `${RELEASES_URL}/download/latest.json`,
      {
        headers: { Accept: "application/json" },
        next: { revalidate: 300 },
        signal: expect.any(AbortSignal),
      },
    );
  });

  it.each(["aarch64", "x86_64"])(
    "serves the DMG for the requested Mac chip %s",
    async (arch) => {
      const target = "darwin-" + arch;
      const base = installerUrl.replace("x64-setup.exe", arch);
      const request = new Request(
        "https://www.corneta.live/download?platform=" + target,
      );
      for (const url of [
        base + ".app.tar.gz",
        installerUrl,
        base.replace("github.com", "example.com") + ".app.tar.gz",
      ]) {
        fetcher.mockResolvedValueOnce(
          Response.json({
            ...manifest,
            platforms: { [target]: { url, signature: "fixture" } },
          }),
        );
        expect((await GET(request)).headers.get("location")).toBe(
          url === base + ".app.tar.gz" ? base + ".dmg" : RELEASES_URL,
        );
      }
      expect((await GET(request)).headers.get("location")).toBe(RELEASES_URL);
    },
  );

  it.each([
    ["linux-aarch64-appimage", "aarch64.AppImage"],
    ["linux-aarch64-deb", "aarch64.deb"],
    ["linux-x86_64-appimage", "x86_64.AppImage"],
    ["linux-x86_64-deb", "x86_64.deb"],
  ])(
    "serves only the published Linux package for %s",
    async (target, suffix) => {
      const url = installerUrl.replace("x64-setup.exe", suffix);
      const request = new Request(
        "https://www.corneta.live/download?platform=" + target,
      );
      const entry = { url, signature: "fixture" };
      fetcher.mockResolvedValueOnce(
        Response.json({ ...manifest, platforms: { [target]: entry } }),
      );
      const download = await GET(request);
      expect(download.headers.get("location")).toBe(url);
      expect(download.headers.get("cache-control")).toBe(
        "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      );

      for (const platform of [
        { ...entry, signature: "" },
        { ...entry, url: url.replace("/v0.8.1/", "/v0.8.0/") },
        { ...entry, url: url.replace("github.com", "example.com") },
        { ...entry, url: url + ".sig" },
        { ...entry, url: installerUrl },
      ]) {
        fetcher.mockResolvedValueOnce(
          Response.json({ ...manifest, platforms: { [target]: platform } }),
        );
        const fallback = await GET(request);
        expect(fallback.headers.get("location")).toBe(RELEASES_URL);
        expect(fallback.headers.get("cache-control")).toBe("no-store");
      }
      expect((await GET(request)).headers.get("location")).toBe(RELEASES_URL);
    },
  );

  it("rejects unknown platforms before fetching the manifest", async () => {
    expect(
      (
        await GET(
          new Request("https://www.corneta.live/download?platform=unknown"),
        )
      ).status,
    ).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("follows a new release without a rebuild or a configured asset alias", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_PRIMARY_CTA_URL",
      `${RELEASES_URL}/download/Corneta-Setup.exe`,
    );
    const nextInstaller = installerUrl.replaceAll("0.8.1", "0.9.0");
    fetcher.mockResolvedValueOnce(Response.json(manifest));
    fetcher.mockResolvedValueOnce(
      Response.json({
        version: "0.9.0",
        platforms: { "windows-x86_64": { url: nextInstaller } },
      }),
    );
    expect((await GET()).headers.get("location")).toBe(installerUrl);
    expect((await GET()).headers.get("location")).toBe(nextInstaller);
  });

  it.each([
    "https://example.com/Corneta.exe",
    "http://github.com/pitroldev/corneta/releases/download/v0.8.1/Corneta.exe",
    "https://github.com/another/project/releases/download/v0.8.1/Corneta.exe",
    installerUrl.replace("github.com", "secret@github.com"),
    `${installerUrl}?download=1`,
    `${installerUrl}#download`,
    `${RELEASES_URL}/download/Corneta-Setup.exe`,
    installerUrl.replace("/v0.8.1/", "/v0.8.0/"),
    installerUrl.replace(".exe", ".msi"),
    installerUrl.replace("Corneta_", "%2fCorneta_"),
    installerUrl.replace("Corneta_", "%0d%0aCorneta_"),
  ])(
    "falls back instead of redirecting to an invalid installer: %s",
    async (url) => {
      fetcher.mockResolvedValueOnce(
        Response.json({
          ...manifest,
          platforms: { "windows-x86_64": { url } },
        }),
      );
      await expectFallback();
    },
  );

  it.each([
    null,
    [],
    {},
    { ...manifest, version: null },
    { ...manifest, version: 8.1 },
    { ...manifest, platforms: null },
    { ...manifest, platforms: [] },
    { ...manifest, platforms: { "windows-aarch64": { url: installerUrl } } },
    { ...manifest, platforms: { "windows-x86_64": null } },
    { ...manifest, platforms: { "windows-x86_64": { url: {} } } },
  ])(
    "falls back for a malformed or unsupported manifest: %j",
    async (value) => {
      fetcher.mockResolvedValueOnce(Response.json(value));
      await expectFallback();
    },
  );

  it.each([404, 429, 503])(
    "falls back on upstream HTTP %i without reading its body",
    async (status) => {
      const cancel = vi.fn();
      fetcher.mockResolvedValueOnce(
        new Response(new ReadableStream({ cancel }), { status }),
      );
      await expectFallback();
      expect(cancel).toHaveBeenCalledOnce();
    },
  );

  it("falls back on a network failure", async () => {
    fetcher.mockRejectedValueOnce(new TypeError("Network unavailable"));
    await expectFallback();
  });

  it.each(["", "{", "<html>Unavailable</html>"])(
    "falls back on invalid JSON: %j",
    async (body) => {
      fetcher.mockResolvedValueOnce(new Response(body));
      await expectFallback();
    },
  );

  it("bounds chunked manifests and cancels an oversized response", async () => {
    const cancel = vi.fn();
    fetcher.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          pull(controller) {
            controller.enqueue(new Uint8Array(32_768));
          },
          cancel,
        }),
      ),
    );
    await expectFallback();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it("does not wait indefinitely for a stalled manifest body", async () => {
    vi.useFakeTimers();
    const cancel = vi.fn();
    fetcher.mockResolvedValueOnce(new Response(new ReadableStream({ cancel })));
    const result = expectFallback();
    await vi.advanceTimersByTimeAsync(5_000);
    await result;
    expect(cancel).toHaveBeenCalledOnce();
  });
});
