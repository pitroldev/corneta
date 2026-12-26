import { describe, expect, it } from "vitest";
import {
  findFirstCategory,
  findGameCategory,
  gameNames,
  sameCategory,
} from "./gameCategory";

const CATALOG = [
  "Call of Duty",
  "Call of Duty: Warzone",
  "Counter-Strike",
  "Cyberpunk 2077",
  "Dark Souls",
  "DARK SOULS III",
  "ELDEN RING",
  "INSIDE",
  "Just Chatting",
  "League of Legends",
  "Marvel's Spider-Man 2",
  "Minecraft",
  "Minecraft Dungeons",
  "Overwatch 2",
  "Pokémon GO",
  "Resident Evil 4",
  "Rocket League",
  "Terraria",
  "The Witcher 3: Wild Hunt",
  "VALORANT",
];

/** Looser than the platforms' search: any word of the query somewhere in the name. */
const search = async (query: string) => {
  const plain = (text: string) =>
    text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return CATALOG.filter((name) =>
    plain(query)
      .split(" ")
      .some((word) => plain(name).includes(word)),
  ).map((name) => ({ name, platforms: ["twitch" as const] }));
};
const found = async (title: string) =>
  (await findGameCategory(title, search))?.name ?? null;

describe("findGameCategory", () => {
  it.each([
    ["Minecraft", "Minecraft"],
    ["Minecraft 1.21.4 - Singleplayer", "Minecraft"],
    [
      "Minecraft* 1.20.1-forge-47.2.0 - Multiplayer (3rd-party Server)",
      "Minecraft",
    ],
    ["VALORANT  ", "VALORANT"],
    ["League of Legends (TM) Client", "League of Legends"],
    ["Rocket League (64-bit, DX11, Cooked)", "Rocket League"],
    ["Cyberpunk 2077 (C) 2020 by CD Projekt RED", "Cyberpunk 2077"],
    ["ELDEN RING™", "ELDEN RING"],
    ["DARK SOULS™ III", "DARK SOULS III"],
    ["The Witcher 3", "The Witcher 3: Wild Hunt"],
    ["Call of Duty®: Warzone™", "Call of Duty: Warzone"],
    ["Terraria: Shut Up and Dig Gaiden!", "Terraria"],
    ["Marvel’s Spider-Man 2", "Marvel's Spider-Man 2"],
    ["Pokemon GO", "Pokémon GO"],
    ["Counter-Strike 2", "Counter-Strike"],
    ["Overwatch", "Overwatch 2"],
  ])("knows %s as %s", async (title, category) => {
    expect(await found(title)).toBe(category);
  });

  it.each([
    "Inside the Backrooms",
    "Resident Evil Village",
    "Minecraft Launcher Beta Edition Nightly",
    "Discord",
    "™",
    "",
  ])("suggests nothing for %s", async (title) => {
    expect(await found(title)).toBeNull();
  });

  it("stops at the first search with the exact name", async () => {
    const asked: string[] = [];
    await findGameCategory("Minecraft 1.21.4", (query) => {
      asked.push(query);
      return search(query);
    });
    expect(asked).toEqual(["Minecraft"]);
    expect(gameNames("Terraria: Dig!")).toEqual(["Terraria: Dig!", "Terraria"]);
  });
});

it("asks without the number when the numbered name is unknown", async () => {
  const strict = async (query: string) =>
    CATALOG.filter((name) =>
      name.toLowerCase().includes(query.toLowerCase()),
    ).map((name) => ({ name, platforms: ["kick" as const] }));
  expect((await findGameCategory("Counter-Strike 2", strict))?.name).toBe(
    "Counter-Strike",
  );
  expect(await findGameCategory("Diablo 4", strict)).toBeNull();
});

it("takes the first name that a platform knows", async () => {
  const first = async (...names: string[]) =>
    (await findFirstCategory(names, search))?.name ?? null;
  expect(await first("Minecraft 1.21.4", "java")).toBe("Minecraft");
  expect(await first("Window", "Terraria")).toBe("Terraria");
  expect(await first("Window", "java")).toBeNull();
  expect(await first()).toBeNull();
});

it("treats spellings of one game as the same category", () => {
  expect(sameCategory("Counter-Strike", "counter strike")).toBe(true);
  expect(sameCategory("Pokemon GO", "Pokémon GO")).toBe(true);
  expect(sameCategory("Minecraft", "")).toBe(false);
});
