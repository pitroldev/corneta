import { createHash } from "node:crypto";
import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("./posthog", () => ({ reportApiFailure: vi.fn() }));

import { GET as callback } from "../../app/api/v1/oauth/instagram/callback/route";
import { POST as exchange } from "../../app/api/v1/oauth/instagram/exchange/route";
import { POST as refresh } from "../../app/api/v1/oauth/instagram/refresh/route";
import { GET as start } from "../../app/api/v1/oauth/instagram/start/route";
import { siteUrl } from "../site";
import { createRateLimiter } from "./rate-limit-core";

const APP_SECRET = "synthetic-meta-app-secret";
const VERIFIER = "v".repeat(43);
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const META_CODE = "synthetic.meta-code_1";
const TOKEN_ENDPOINT = "https://graph.facebook.com/v27.0/oauth/access_token";
const REDIRECT_URI = new URL("/api/v1/oauth/instagram/callback", siteUrl).href;
const fetcher = vi.fn<typeof fetch>();
let previousLimiter: typeof globalThis.cornetaOAuthRateLimiter;

const address = { "x-vercel-forwarded-for": "203.0.113.8" };

function get(route: "start" | "callback", query: Record<string, string>) {
  return new Request(
    `https://corneta.test/api/v1/oauth/instagram/${route}?${new URLSearchParams(query)}`,
    { headers: address },
  );
}

function post(route: "exchange" | "refresh", body: unknown) {
  return new Request(`https://corneta.test/api/v1/oauth/instagram/${route}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...address },
    body: JSON.stringify(body),
  });
}

const redirect = (response: Response) => {
  expect(response.status).toBe(302);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  return new URL(response.headers.get("location")!);
};

const signedCode = async (state = CHALLENGE, code = META_CODE) =>
  redirect(await callback(get("callback", { code, state }))).searchParams.get(
    "code",
  )!;

const metaError = (status: number, code: number) =>
  Response.json(
    { error: { message: `leak ${APP_SECRET}`, type: "OAuthException", code } },
    { status },
  );

const form = (call: number) =>
  Object.fromEntries(
    new URLSearchParams(String(fetcher.mock.calls[call][1]?.body)),
  );

beforeEach(() => {
  previousLimiter = globalThis.cornetaOAuthRateLimiter;
  globalThis.cornetaOAuthRateLimiter = undefined;
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("META_APP_ID", "synthetic-app-id");
  vi.stubEnv("META_APP_SECRET", APP_SECRET);
  vi.stubEnv("META_LOGIN_CONFIG_ID", "synthetic-config-id");
  fetcher.mockReset();
  vi.stubGlobal("fetch", fetcher);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  expect(inspect(vi.mocked(console.error).mock.calls)).not.toContain(
    APP_SECRET,
  );
  globalThis.cornetaOAuthRateLimiter = previousLimiter;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Instagram login through the browser", () => {
  it("opens Meta's dialog with the configured permissions", async () => {
    const dialog = redirect(await start(get("start", { state: CHALLENGE })));
    expect(dialog.origin + dialog.pathname).toBe(
      "https://www.facebook.com/v27.0/dialog/oauth",
    );
    expect(Object.fromEntries(dialog.searchParams)).toEqual({
      client_id: "synthetic-app-id",
      redirect_uri: REDIRECT_URI,
      config_id: "synthetic-config-id",
      response_type: "code",
      state: CHALLENGE,
    });
  });

  it("returns only to the desktop's loopback address", async () => {
    const back = redirect(
      await callback(get("callback", { code: META_CODE, state: CHALLENGE })),
    );
    expect(back.origin + back.pathname).toBe("http://localhost:7396/callback");
    expect(back.searchParams.get("state")).toBe(CHALLENGE);
    expect(back.searchParams.get("code")).toMatch(
      /^[A-Za-z0-9_-]{43}\.synthetic\.meta-code_1$/,
    );
  });

  it.each([
    ["access_denied", "access_denied"],
    ["server_error", "authorization_failed"],
    ["", "authorization_failed"],
  ])(
    "reports a refused login (%s) without Meta's text",
    async (error, expected) => {
      const back = redirect(
        await callback(
          get("callback", {
            error,
            error_description: "text from the provider",
            state: CHALLENGE,
          }),
        ),
      );
      expect(Object.fromEntries(back.searchParams)).toEqual({
        error: expected,
        state: CHALLENGE,
      });
    },
  );

  it.each([
    ["start", start],
    ["callback", callback],
  ] as const)("refuses a malformed state on %s", async (route, handler) => {
    for (const state of ["", "short", `${CHALLENGE}x`, "=".repeat(43)]) {
      const response = await handler(get(route, { state, code: META_CODE }));
      expect(response.status).toBe(400);
      expect(response.headers.get("location")).toBeNull();
      expect(await response.json()).toMatchObject({
        error: { code: "INVALID_PKCE" },
      });
    }
  });
});

describe("Instagram token routes", () => {
  it("exchanges the signed code for a token that lasts", async () => {
    fetcher
      .mockResolvedValueOnce(
        Response.json({ access_token: "short", expires_in: 3_600 }),
      )
      .mockResolvedValueOnce(
        Response.json({ access_token: "long", expires_in: 5_183_944 }),
      );
    const response = await exchange(
      post("exchange", { code: await signedCode(), codeVerifier: VERIFIER }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({
      accessToken: "long",
      expiresIn: 5_183_944,
    });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      TOKEN_ENDPOINT,
      TOKEN_ENDPOINT,
    ]);
    expect(
      fetcher.mock.calls.every(([, init]) => init?.method === "POST"),
    ).toBe(true);
    expect(form(0)).toEqual({
      client_id: "synthetic-app-id",
      client_secret: APP_SECRET,
      redirect_uri: REDIRECT_URI,
      code: META_CODE,
    });
    expect(form(1)).toEqual({
      grant_type: "fb_exchange_token",
      client_id: "synthetic-app-id",
      client_secret: APP_SECRET,
      fb_exchange_token: "short",
    });
  });

  it("refuses a code that did not come from this login", async () => {
    const signed = await signedCode();
    const otherLogin = await signedCode(
      createHash("sha256").update("w".repeat(43)).digest("base64url"),
    );
    const [proof] = signed.split(".");
    for (const code of [
      META_CODE,
      otherLogin,
      `${proof}.another-code`,
      `${proof}.`,
      `.${META_CODE}`,
      "no-separator",
    ]) {
      const response = await exchange(
        post("exchange", { code, codeVerifier: VERIFIER }),
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        error: { code: "INVALID_PKCE", retryable: false },
      });
    }
    const wrongVerifier = await exchange(
      post("exchange", { code: signed, codeVerifier: "w".repeat(43) }),
    );
    expect(wrongVerifier.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refuses codes signed before the app secret changed", async () => {
    const signed = await signedCode();
    vi.stubEnv("META_APP_SECRET", "another-synthetic-secret");
    const response = await exchange(
      post("exchange", { code: signed, codeVerifier: VERIFIER }),
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("renews a valid session", async () => {
    fetcher.mockResolvedValueOnce(
      Response.json({ access_token: "renewed", expires_in: 5_184_000 }),
    );
    const response = await refresh(post("refresh", { accessToken: "current" }));
    expect(await response.json()).toEqual({
      accessToken: "renewed",
      expiresIn: 5_184_000,
    });
    expect(form(0)).toMatchObject({
      grant_type: "fb_exchange_token",
      fb_exchange_token: "current",
    });
  });

  it.each([
    {
      code: 190,
      status: 401,
      error: "OAUTH_SESSION_EXPIRED",
      retryable: false,
    },
    {
      code: 2,
      status: 502,
      error: "PROVIDER_REJECTED_REQUEST",
      retryable: true,
    },
  ])(
    "maps Meta's error $code on renewal to HTTP $status",
    async ({ code, status, error, retryable }) => {
      fetcher.mockResolvedValueOnce(metaError(400, code));
      const response = await refresh(
        post("refresh", { accessToken: "current" }),
      );
      const text = await response.text();
      expect(response.status).toBe(status);
      expect(JSON.parse(text)).toMatchObject({
        error: { code: error, retryable },
      });
      expect(text).not.toContain(APP_SECRET);
      expect(text).not.toContain("current");
    },
  );

  it("does not invite retrying a code Meta already refused", async () => {
    fetcher.mockResolvedValueOnce(metaError(400, 100));
    const response = await exchange(
      post("exchange", { code: await signedCode(), codeVerifier: VERIFIER }),
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: { code: "PROVIDER_REJECTED_REQUEST", retryable: false },
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

const send = {
  start: () => start(get("start", { state: CHALLENGE })),
  callback: () =>
    callback(get("callback", { code: META_CODE, state: CHALLENGE })),
  exchange: () =>
    exchange(post("exchange", { code: "x.y", codeVerifier: VERIFIER })),
  refresh: () => refresh(post("refresh", { accessToken: "current" })),
};

describe("Instagram routes under load or without configuration", () => {
  it.each(
    (
      ["META_APP_ID", "META_APP_SECRET", "META_LOGIN_CONFIG_ID"] as const
    ).flatMap((missing) =>
      (Object.keys(send) as (keyof typeof send)[]).map((route) => ({
        missing,
        route,
      })),
    ),
  )("answers $route without $missing", async ({ missing, route }) => {
    vi.stubEnv(missing, undefined);
    const response = await send[route]();
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: { code: "OAUTH_NOT_CONFIGURED" },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    { route: "start", limit: 20 },
    { route: "callback", limit: 20 },
    { route: "exchange", limit: 20 },
    { route: "refresh", limit: 60 },
  ] as const)("limits $route to $limit a minute", async ({ route, limit }) => {
    globalThis.cornetaOAuthRateLimiter = createRateLimiter({ now: () => 0 });
    fetcher.mockImplementation(async () =>
      Response.json({ access_token: "renewed" }),
    );
    for (let attempt = 0; attempt < limit; attempt++)
      expect((await send[route]()).status).not.toBe(429);
    expect((await send[route]()).status).toBe(429);
  });
});
