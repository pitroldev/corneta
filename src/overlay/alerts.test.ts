import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALES } from "../lib/i18n/locale";
import type { StreamAlert } from "../lib/types";
import { CHAT_PLATFORMS } from "../platforms";
import { alertPhrase, createAlerts, KINDS } from "./alerts";
import { fakePage } from "./fakeDom";
import type { Shelf } from "./media";
import { sampleAlert } from "./samples";
import type { AlertRules } from "./saved";
import { alertOptions, type OverlaySettings } from "./settings";
import { wordsIn } from "./words";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const platform = CHAT_PLATFORMS[0]!;
/** Six seconds on screen, the exit and the pause before the next one. */
const TURN = 6000 + 480 + 250;
const PICTURE = `${"a".repeat(32)}.png`;

function overlay(settings: OverlaySettings = {}, shelf?: Shelf) {
  const page = fakePage();
  const alerts = createAlerts(page.host, "en", shelf);
  const style = (next: OverlaySettings) =>
    alerts.style(alertOptions({ overlaySound: false, ...next }));
  style(settings);
  return {
    ...alerts,
    style,
    shown: () => page.all("alert"),
    says: () => page.all("head").map(({ textContent }) => textContent),
    icon: () => page.all("emoji")[0]?.textContent,
  };
}
const tip = (over: Partial<StreamAlert> = {}): StreamAlert => ({
  kind: "tip",
  platform,
  user: "Donor",
  amount: 1,
  currency: "BRL",
  ...over,
});

it("serves contributions before the followers that wait together", () => {
  const alerts = overlay();
  for (let i = 0; i < 100; i++)
    alerts.push({ kind: "follow", platform, user: "New" });
  alerts.push(tip());
  expect(alerts.says()).toEqual(["New followed the channel!"]);
  vi.advanceTimersByTime(TURN);
  expect(alerts.says()).toEqual(["Donor tipped R$ 1!"]);
  vi.advanceTimersByTime(TURN);
  expect(alerts.says()).toEqual(["99 new followers!"]);
  vi.advanceTimersByTime(TURN);
  expect(alerts.shown()).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(0);
});

it("follows what the streamer chose for each kind", () => {
  const overlayAlertRules: AlertRules = {
    raid: { off: true },
    tip: {
      min: 10,
      secs: 3,
      emoji: "🍕",
      color: "#123456",
      text: "{nome} pagou {valor} e {bogus}",
    },
  };
  const alerts = overlay({ overlayAlertRules });
  alerts.push({ kind: "raid", platform, user: "Friend", amount: 5 });
  alerts.push(tip({ amount: 9 }));
  expect(alerts.shown()).toHaveLength(0);
  alerts.push(tip({ amount: 10 }));
  expect(alerts.says()).toEqual(["Donor pagou R$ 10 e {bogus}"]);
  expect(alerts.icon()).toBe("🍕");
  expect(alerts.shown()[0]!.style["--accent"]).toBe("#123456");
  vi.advanceTimersByTime(3000 + 480);
  expect(alerts.shown()).toHaveLength(0);
});

describe("a kind of alert with a style of its own", () => {
  it("wears it, and another one when the amount is large", () => {
    const alerts = overlay({
      overlayLook: { shape: "box" },
      overlayAlertRules: {
        tip: {
          look: { shape: "balloon" },
          size: 120,
          big: {
            from: 50,
            look: { shape: "skew" },
            text: "WOW, {name}!",
            secs: 3,
          },
        },
      },
    });
    const worn = () => {
      const [box] = alerts.shown();
      return [box!.dataset.shape, box!.style.fontSize];
    };
    alerts.push(tip({ amount: 49 }));
    expect(worn()).toEqual(["balloon", "1.2em"]);
    vi.advanceTimersByTime(TURN + 1000);
    alerts.push(tip({ amount: 50 }));
    expect(worn()).toEqual(["skew", "1.2em"]);
    expect(alerts.says()).toEqual(["WOW, Donor!"]);
    vi.advanceTimersByTime(3000 + 1000);
    alerts.push({ kind: "raid", platform, user: "Friend", amount: 500 });
    expect(worn()).toEqual(["box", undefined]);
  });

  it("can have a party when nothing else was chosen", () => {
    const overlayAlertRules: AlertRules = {
      tip: { look: { shape: "ticket" }, big: { from: 50, size: 200 } },
      raid: { party: "coins" },
      sub: { big: { from: 5, enter: "spin" } },
    };
    const { rules, look } = alertOptions({ overlayAlertRules });
    expect(look).toBeNull();
    expect(rules.raid!.look!.shape).toBe("box");
    expect(rules.sub!.look).toBeUndefined();
    expect(rules.sub!.big!.look!.shape).toBe("box");
    // The large one keeps what the kind already wears.
    expect(rules.tip!.big!.look).toBeUndefined();
    const dressed = alertOptions({
      overlayAlertRules,
      overlayLook: { shape: "burst" },
    });
    expect(dressed.rules.raid!.look).toBeUndefined();
  });
});

it.each([
  [{}, 15, 15],
  [{ min: 100 }, 100, 100],
  [{ big: { from: 50 } }, 15, 50],
  [{ big: { from: 10 } }, 5, 15],
  [{ min: 8, big: { from: 10 } }, 8, 15],
])("shows an example on each side of %o", (rule, usual, large) => {
  const say = wordsIn("en");
  expect(sampleAlert("tip", say, rule).amount).toBe(usual);
  expect(sampleAlert("tip", say, rule, true).amount).toBe(large);
});

it("takes a new look while an alert is up", () => {
  const alerts = overlay();
  alerts.push(tip());
  alerts.style({ overlayLook: { shape: "burst" } });
  expect(alerts.shown()).toHaveLength(1);
  expect(alerts.shown()[0]!.classList.contains("ov-box")).toBe(true);
  vi.advanceTimersByTime(TURN + 1000);
  expect(alerts.shown()).toHaveLength(0);
});

describe("an alert with a picture", () => {
  const rules = { overlayAlertRules: { tip: { image: PICTURE } } };
  const shelf = (address: string | null) => ({
    read: vi.fn(async () => null),
    keep: vi.fn(),
    open: vi.fn(async () => address),
    close: vi.fn(),
  });

  it("goes up with its emoji when the file is gone", async () => {
    const alerts = overlay(rules, shelf(null));
    alerts.push(tip());
    await vi.advanceTimersByTimeAsync(0);
    expect(alerts.icon()).toBe("💰");
  });

  it("does not wait long for a slow one, nor keeps it when it comes", async () => {
    const files = shelf("blob:slow");
    const alerts = overlay(rules, files);
    const made = vi.spyOn(document, "createElement");
    alerts.push(tip());
    await vi.advanceTimersByTimeAsync(1499);
    expect(alerts.shown()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(alerts.icon()).toBe("💰");
    const picture = made.mock.results[0]!.value as EventTarget;
    picture.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(0);
    expect(files.close).toHaveBeenCalledWith("blob:slow");
  });

  it("puts a slow one in the preview when it comes, unless another alert is up", async () => {
    const files = shelf("blob:slow");
    const alerts = overlay(rules, files);
    const made = vi.spyOn(document, "createElement");
    alerts.hold(tip(), "still");
    await vi.advanceTimersByTimeAsync(1500);
    expect(alerts.icon()).toBe("💰");
    const arrive = async () => {
      const [picture] = made.mock.results
        .map(({ value }) => value as EventTarget & { src?: string })
        .filter(({ src }) => src);
      made.mockClear();
      picture!.dispatchEvent(new Event("load"));
      await vi.advanceTimersByTimeAsync(0);
    };
    await arrive();
    expect(alerts.icon()).toBeUndefined();
    expect(alerts.shown()).toHaveLength(1);
    expect(files.close).not.toHaveBeenCalled();

    alerts.hold(tip(), "still");
    await vi.advanceTimersByTimeAsync(1500);
    alerts.hold({ kind: "raid", platform, user: "Friend", amount: 5 }, "still");
    files.close.mockClear();
    await arrive();
    expect(alerts.says()).toEqual(["Friend raided with 5!"]);
    expect(files.close).toHaveBeenCalledWith("blob:slow");
  });

  it("reads its files ahead of time and lets go of the ones it left", () => {
    const files = shelf(null);
    const alerts = overlay(rules, files);
    expect(files.keep).toHaveBeenLastCalledWith([PICTURE]);
    alerts.style({});
    expect(files.keep).toHaveBeenLastCalledWith([]);
  });
});

it.each(LOCALES)("fills in every phrase in %s", (locale) => {
  const say = wordsIn(locale);
  for (const kind of KINDS) {
    const { template, vars } = alertPhrase(sampleAlert(kind, say), locale, say);
    const said = template.replace(
      /\{(\w+)\}/g,
      (_, slot: keyof typeof vars) => vars[slot],
    );
    expect(said, kind).not.toMatch(/undefined|NaN|\{|^\s|\s$| {2}/);
  }
});
