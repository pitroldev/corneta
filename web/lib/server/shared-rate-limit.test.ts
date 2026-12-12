import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { rateLimit } from "./rate-limit";
import { clientAddress } from "./rate-limit-core";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("shared OAuth quotas", () => {
  it("keeps the address out of an atomic counter and returns the remaining window", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ result: [1, 60000] }))
      .mockResolvedValueOnce(Response.json({ result: [2, 4221] }));
    vi.stubGlobal("fetch", send);
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://cache.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "synthetic");
    await rateLimit("kick:revoke:203.0.113.9", 1, 60000);
    await expect(
      rateLimit("kick:revoke:203.0.113.9", 1, 60000),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 5 });
    const [first, second] = send.mock.calls;
    expect(first[1]?.body).toEqual(second[1]?.body);
    const command = JSON.parse(String(first[1]?.body));
    expect(command).toEqual([
      "EVAL",
      expect.stringContaining("PEXPIRE"),
      "1",
      expect.stringMatching(/^corneta:oauth:[a-f0-9]{64}$/),
      "60000",
    ]);
    expect(first[1]?.body).not.toContain("203.0.113");
    expect(first[1]?.body).not.toContain("synthetic");
    expect(first[1]?.redirect).toBe("error");
  });
  it("never falls through to fresh local counters during an outage", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ error: "unavailable" }));
    vi.stubGlobal("fetch", send);
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://cache.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    await expect(rateLimit("x", 2, 1000)).rejects.toMatchObject({
      status: 503,
    });
    expect(send).not.toHaveBeenCalled();
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "synthetic");
    await expect(rateLimit("x", 2, 1000)).rejects.toMatchObject({
      status: 503,
    });
  });
  it("selects the first hop only on trusted, well formed chains", () => {
    const request = (chain: string) =>
      new Request("https://site.test", {
        headers: { "x-vercel-forwarded-for": chain },
      });
    expect(
      clientAddress(request("203.0.113.9, 10.0.0.1"), { VERCEL: "1" }),
    ).toBe("203.0.113.9");
    expect(clientAddress(request("203.0.113.9, bogus"), { VERCEL: "1" })).toBe(
      "unknown",
    );
    expect(clientAddress(request("203.0.113.9, 10.0.0.1"), {})).toBe("unknown");
  });
});
