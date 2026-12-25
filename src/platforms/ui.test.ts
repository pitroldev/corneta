import { describe, expect, it } from "vitest";
import { ACCOUNT_PLATFORMS } from ".";
import type { AccountPlatform } from "./types";
import { accountPanels } from "./ui";

const login = (...connected: AccountPlatform[]) =>
  Object.fromEntries(
    ACCOUNT_PLATFORMS.map((id) => [
      id,
      { state: connected.includes(id) ? "connected" : "out" },
    ]),
  ) as Record<AccountPlatform, { state: string }>;

describe("accounts listed in the chat settings", () => {
  it("lists the accounts behind the chat channels", () => {
    expect(
      accountPanels([{ platform: "kick" }, { platform: "cinefy" }], login()),
    ).toEqual(["kick"]);
    expect(accountPanels([], login())).toEqual([]);
  });

  it("keeps a way out for a login that has no chat channel", () => {
    expect(accountPanels([], login("kick"))).toEqual(["kick"]);
    expect(accountPanels([{ platform: "twitch" }], login("kick"))).toEqual([
      "twitch",
      "kick",
    ]);
  });

  it("leaves out accounts that sign out in their own card", () => {
    expect(accountPanels([], login("instagram"))).toEqual([]);
  });
});
