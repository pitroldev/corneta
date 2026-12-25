import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "../site";
import { ApiError, NO_STORE_HEADERS, providerForm } from "./http";
import { getOAuthConfig, type OAuthServerConfig } from "./oauth-config";
import { oauthTokens } from "./oauth-tokens";
import type { ApiTelemetryContext } from "./telemetry-reporter";

type InstagramApp = OAuthServerConfig["instagram"];

const GRAPH_VERSION = "v27.0";
const TOKEN_ENDPOINT = `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`;
const DESKTOP_CALLBACK = "http://localhost:7396/callback";
const S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
const PKCE_VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
const MAX_CODE_LENGTH = 3_072;
const EXPIRED_SESSION = 190;

const invalidChallenge = () =>
  new ApiError(400, "INVALID_PKCE", "Invalid login challenge.");

export function instagramApp(): InstagramApp {
  const { instagram } = getOAuthConfig();
  if (!instagram.appId || !instagram.appSecret || !instagram.configId) {
    throw new ApiError(
      503,
      "OAUTH_NOT_CONFIGURED",
      "Instagram OAuth is not configured on the server.",
    );
  }
  return instagram;
}

const redirectUri = () =>
  new URL("/api/v1/oauth/instagram/callback", siteUrl).href;

// Meta has no PKCE for this flow. The desktop sends its S256 challenge as `state`, the callback
// signs the code together with it, and only the holder of the verifier can exchange that code.
function codeProof(app: InstagramApp, challenge: string, code: string) {
  return createHmac("sha256", app.appSecret)
    .update(`corneta:instagram:callback:v1\n${challenge}\n${code}`)
    .digest("base64url");
}

export function loginChallenge(request: Request) {
  const state = new URL(request.url).searchParams.get("state") ?? "";
  if (!S256_CHALLENGE.test(state)) throw invalidChallenge();
  return state;
}

export function loginDialogUrl(app: InstagramApp, challenge: string) {
  const url = new URL(`https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`);
  url.search = new URLSearchParams({
    client_id: app.appId,
    redirect_uri: redirectUri(),
    config_id: app.configId,
    response_type: "code",
    state: challenge,
  }).toString();
  return url.href;
}

/** Hands Meta's answer to the desktop. Its own error text stays out of the address. */
export function desktopCallbackUrl(
  app: InstagramApp,
  challenge: string,
  answer: URLSearchParams,
) {
  const url = new URL(DESKTOP_CALLBACK);
  const code = answer.get("code");
  if (code && code.length <= MAX_CODE_LENGTH) {
    url.searchParams.set("code", `${codeProof(app, challenge, code)}.${code}`);
  } else {
    url.searchParams.set(
      "error",
      answer.get("error") === "access_denied"
        ? "access_denied"
        : "authorization_failed",
    );
  }
  url.searchParams.set("state", challenge);
  return url.href;
}

export function openSignedCode(
  app: InstagramApp,
  signedCode: string,
  codeVerifier: string,
) {
  const separator = signedCode.indexOf(".");
  const proof = Buffer.from(signedCode.slice(0, Math.max(separator, 0)));
  const code = signedCode.slice(separator + 1);
  if (!PKCE_VERIFIER.test(codeVerifier) || !code) throw invalidChallenge();
  const challenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  const expected = Buffer.from(codeProof(app, challenge, code));
  if (proof.length !== expected.length || !timingSafeEqual(proof, expected))
    throw invalidChallenge();
  return code;
}

async function requestToken(
  fields: Record<string, string>,
  rejected: ApiError,
) {
  // Meta documents GET. The endpoint reads the same fields from a form, which keeps the app
  // secret, the code and the token out of URLs and therefore out of request logs.
  const { response, body } = await providerForm(TOKEN_ENDPOINT, fields);
  if (response.ok) return oauthTokens(body, "Meta");
  const code = (body.error as { code?: unknown } | undefined)?.code;
  if (code === EXPIRED_SESSION) {
    throw new ApiError(
      401,
      "OAUTH_SESSION_EXPIRED",
      "The Instagram session expired; sign in again.",
    );
  }
  throw rejected;
}

export function exchangeCode(app: InstagramApp, code: string) {
  return requestToken(
    {
      client_id: app.appId,
      client_secret: app.appSecret,
      redirect_uri: redirectUri(),
      code,
    },
    new ApiError(
      502,
      "PROVIDER_REJECTED_REQUEST",
      "Meta rejected the login exchange.",
    ),
  );
}

/** Trades a valid token for one that lasts about 60 days. */
export async function extendToken(app: InstagramApp, accessToken: string) {
  const extended = await requestToken(
    {
      grant_type: "fb_exchange_token",
      client_id: app.appId,
      client_secret: app.appSecret,
      fb_exchange_token: accessToken,
    },
    new ApiError(
      502,
      "PROVIDER_REJECTED_REQUEST",
      "Meta rejected the session renewal.",
      true,
    ),
  );
  return {
    accessToken: extended.accessToken,
    expiresIn: extended.expiresIn,
  };
}

export function redirectWithoutTrace(
  location: string,
  context: ApiTelemetryContext,
) {
  return new Response(null, {
    status: 302,
    headers: {
      ...NO_STORE_HEADERS,
      Location: location,
      "Referrer-Policy": "no-referrer",
      "X-Request-Id": context.requestId,
    },
  });
}
