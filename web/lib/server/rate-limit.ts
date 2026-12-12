import "server-only";
import { createHmac } from "node:crypto";
import { createRateLimiter, unavailable, limited } from "./rate-limit-core";

declare global {
  var cornetaOAuthRateLimiter: ReturnType<typeof createRateLimiter> | undefined;
}

const increment = `
local n = redis.call("INCR", KEYS[1])
if n == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]) end
return {n, redis.call("PTTL", KEYS[1])}
`;

async function shared(
  url: string,
  token: string,
  key: string,
  limit: number,
  windowMs: number,
) {
  let result: unknown;
  try {
    const endpoint = new URL(url);
    if (
      endpoint.protocol !== "https:" ||
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash ||
      !token ||
      !key ||
      key.length > 256 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      !Number.isSafeInteger(windowMs) ||
      windowMs < 1
    )
      throw unavailable();
    const digest = createHmac("sha256", token).update(key).digest("hex");
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify([
        "EVAL",
        increment,
        "1",
        "corneta:oauth:" + digest,
        String(windowMs),
      ]),
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      throw unavailable();
    }
    result = (await response.json()).result;
  } catch {
    throw unavailable();
  }
  if (
    !Array.isArray(result) ||
    result.length !== 2 ||
    !Number.isSafeInteger(result[0]) ||
    !Number.isSafeInteger(result[1]) ||
    result[0] < 1 ||
    result[1] < 0
  )
    throw unavailable();
  if (result[0] > limit) throw limited(result[1]);
}

export function rateLimit(key: string, limit: number, windowMs: number) {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url || token) return shared(url ?? "", token ?? "", key, limit, windowMs);
  const limiter = (globalThis.cornetaOAuthRateLimiter ??= createRateLimiter());
  return limiter(key, limit, windowMs);
}
