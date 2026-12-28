import { describe, expect, it } from "vitest";
import { buildI18n } from "../../../lib/i18n/core";
import { pt } from "../../../lib/i18n/pt";
import { folderName, savedNews } from "./news";

const i18n = buildI18n("pt-BR", pt);
const file = (slug: string, over = {}) => ({
  slug,
  path: `C:\\Users\\a b\\Videos\\${slug}.mp4`,
  earlyMs: 0,
  hdr: false,
  ...over,
});
const news = (over: Partial<Parameters<typeof savedNews>[0]> = {}) =>
  savedNews(
    { saved: [], failures: [], cancelled: false, missingBytes: 0, ...over },
    "Vídeos",
    i18n,
  );

describe("what is said after saving", () => {
  it("tells where one cut is and what it is called", () => {
    expect(news({ saved: [file("clutch-00h07m06s")] })).toEqual({
      tone: "ok",
      title: "Salvei na pasta Vídeos.",
      text: "clutch-00h07m06s.mp4.",
      opens: true,
    });
  });

  it("admits when the file starts before what was marked, unless nobody would notice", () => {
    const early = (earlyMs: number) =>
      news({ saved: [file("a", { earlyMs })] })?.text;
    expect(early(99)).toBe("a.mp4.");
    expect(early(1_940)).toBe(
      "a.mp4. Começa 1,9\u00a0s antes do que você marcou.",
    );
    const some = [file("a"), file("b", { earlyMs: 2_000 })];
    expect(news({ saved: some })).toMatchObject({
      title: "Salvei 2 cortes na pasta Vídeos.",
      text: "Alguns começam até 2,0\u00a0s antes.",
    });
  });

  it("tells why a recording in HDR starts early, whoever clicked before knowing it", () => {
    const hdr = { earlyMs: 1_300, hdr: true };
    const text = (...saved: ReturnType<typeof file>[]) => news({ saved })?.text;
    expect(text(file("a", hdr))).toBe(
      "a.mp4. Por estar em HDR, começa 1,3\u00a0s antes do que você marcou.",
    );
    expect(text(file("a", { ...hdr, earlyMs: 0 }))).toBe("a.mp4.");
    expect(text(file("a", hdr), file("b"))).toBe(
      "Por estarem em HDR, alguns começam até 1,3\u00a0s antes.",
    );
    // Not only for that reason.
    expect(text(file("a", hdr), file("b", { earlyMs: 2_000 }))).toBe(
      "Alguns começam até 2,0\u00a0s antes.",
    );
  });

  it("tells a taken name only when it is not already in sight", () => {
    const taken = file("a", { path: "/home/a/Vídeos/a-2.mp4" });
    expect(news({ saved: [taken] })?.text).toBe("a-2.mp4.");
    expect(news({ saved: [taken, file("b")] })?.text).toBe(
      "Já tinha arquivo com esse nome: pus um número no fim.",
    );
  });

  it("keeps what was saved in sight when something else went wrong", () => {
    const failures = [{ slug: "b", reason: "A gravação sumiu." }];
    expect(news({ saved: [file("a")], failures })).toMatchObject({
      tone: "warn",
      title: "Salvei na pasta Vídeos.",
      text: "1 não saiu.",
      opens: true,
    });
    expect(news({ saved: [file("a")], cancelled: true })).toMatchObject({
      tone: "ok",
      text: "Parei no meio, como você pediu. a.mp4.",
    });
    expect(
      news({ saved: [file("a")], missingBytes: 1_610_612_736 }),
    ).toMatchObject({
      tone: "bad",
      title: "Falta espaço no disco.",
      text: "Libera uns 1,5\u00a0GB e salva de novo. Salvei na pasta Vídeos.",
      opens: true,
    });
  });

  it("gives the reason of the only one that failed, and stays quiet when it was called off", () => {
    const failures = [{ slug: "a", reason: "A gravação sumiu." }];
    expect(news({ failures })).toMatchObject({
      tone: "bad",
      text: "A gravação sumiu.",
      opens: false,
    });
    expect(news({ failures: [...failures, ...failures] })?.text).toBe("");
    expect(news({ missingBytes: 1 })).toMatchObject({
      text: "Libera uns 1\u00a0MB e salva de novo.",
      opens: false,
    });
    expect(news({ cancelled: true })).toBeNull();
  });
});

it("calls a folder by its last name", () => {
  expect(folderName("", i18n.t)).toBe("Vídeos");
  expect(folderName("D:\\Lives 2026\\Cortes\\", i18n.t)).toBe("Cortes");
  expect(folderName("/Volumes/Disco/Cortes", i18n.t)).toBe("Cortes");
  expect(folderName("E:\\", i18n.t)).toBe("E:");
});
