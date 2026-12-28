import { describe, expect, it } from "vitest";
import type { MessageKey } from "./i18n";
import { en } from "./i18n/en";
import { es } from "./i18n/es";
import { pt } from "./i18n/pt";
import { findSettings, settingLines, TOPIC_NAMES } from "./settingsLines";
import { SETTINGS_TOPICS } from "./settingsTopics";

const everywhere = settingLines({ gameChat: true, x11: true });
const find = (
  query: string,
  dict: Record<string, string> = pt,
  lines = everywhere,
) =>
  findSettings(query, lines, (key: MessageKey) => dict[key]).map(
    (line) => line.id,
  );

describe("the lines of Settings", () => {
  it("cover every topic, in the order of the index", () => {
    const topics = everywhere.map((line) => line.topic);
    expect([...new Set(topics)]).toEqual([...SETTINGS_TOPICS]);
    const order = topics.map((topic) => SETTINGS_TOPICS.indexOf(topic));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("have ids of their own, and a switch in the same topic when they depend on one", () => {
    const ids = everywhere.map((line) => line.id);
    expect(new Set(ids).size).toBe(ids.length);
    const onlyHere = everywhere.filter(
      ({ topic, behind }) => behind && topic !== "shortcuts",
    );
    expect(onlyHere.length).toBeGreaterThan(0);
    for (const { topic, behind } of onlyHere)
      expect(everywhere.find((line) => line.id === behind)?.topic).toBe(topic);
  });

  it("leave out what this system does not have", () => {
    const here = settingLines({ gameChat: false, x11: false });
    const missing = everywhere.filter(
      (line) => !here.some((one) => one.id === line.id),
    );
    expect(missing.map((line) => line.id)).toEqual([
      "shortcut-gameChat",
      "shortcut-chatCorner",
      "system.x11",
    ]);
  });
});

describe("findSettings", () => {
  it("finds a line by its name or by a similar word, with or without accents", () => {
    expect(find("gravar o chat")).toEqual(["record.chat"]);
    expect(find("bandeja")).toEqual(["system.tray"]);
    expect(find("websocket")).toEqual(["obs.connection", "obs.password"]);
    expect(find("diretorio")).toEqual(["record.dir"]);
    expect(find("DIRETÓRIO")).toEqual(["record.dir"]);
    expect(find("lufs")).toEqual([
      "protection-loudness",
      "protection-loudness-target",
    ]);
  });

  it("answers in the three languages", () => {
    expect(find("tray", en)).toEqual(["system.tray"]);
    expect(find("folder", en)).toEqual(["record.dir"]);
    expect(find("bandeja", es)).toEqual(["system.tray"]);
    expect(find("carpeta", es)).toEqual(["record.dir"]);
  });

  it("knows the names these settings had before", () => {
    for (const [query, id] of [
      ["logs", "logs"],
      ["backup", "data.backup"],
      ["modo deck", "deck"],
      ["auto-bitrate", "protection-bitrate"],
      ["normalizador", "protection-loudness"],
      ["proteção contra quedas", "protection-brb"],
      ["segurança", "protection-brb"],
      ["escudo", "protection-brb"],
      ["aparência", "theme"],
      ["telemetria", "data.usage"],
      ["iniciar sessão", "system.autostart"],
      ["marcador", "shortcut-markMoment"],
    ])
      expect(find(query), query).toContain(id);
  });

  it("lists a whole topic by its name", () => {
    for (const dict of [pt, en, es])
      for (const topic of SETTINGS_TOPICS) {
        const lines = everywhere.filter((line) => line.topic === topic);
        const found = find(dict[TOPIC_NAMES[topic]], dict);
        expect(found).toEqual(
          expect.arrayContaining(lines.map(({ id }) => id)),
        );
      }
  });

  it("finds nothing for a word nobody uses here", () => {
    expect(find("xilofone")).toEqual([]);
  });
});
