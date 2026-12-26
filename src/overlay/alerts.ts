import type { Locale } from "../lib/i18n/locale";
import type { AlertKind, StreamAlert } from "../lib/types";
import alertsCss from "./alerts.css?inline";
import { backdrop } from "./backdrop";
import boxCss from "./box.css?inline";
import type { Setting } from "./code/frame";
import type { Coded } from "./code/options";
import type { ShownAlert } from "./code/protocol";
import { createStands, type Stand } from "./code/stands";
import { palette } from "./color";
import {
  addStyle,
  el,
  fragmentNodes,
  httpsUrl,
  picture,
  platformColor,
} from "./dom";
import type { FullLook } from "./options";
import { mediaKind, type Shelf } from "./media";
import { enter, idle, leave } from "./motion";
import { applyStyle, createPainter, type Painter } from "./paint";
import { celebrate } from "./party";
import { paintInk } from "./ink";
import { dance, nameOf } from "./person";
import { reveal } from "./reveal";
import type { AlertChange, AlertRules } from "./saved";
import {
  isMade,
  playAddress,
  playSound,
  soundFile,
  type SoundChoice,
} from "./sounds";
import { wordsIn, type Say } from "./words";

export interface AlertOptions {
  position: string;
  seconds: number;
  /** Multiplies the size; 1 is the medium one. */
  scale: number;
  sound: SoundChoice | null;
  volume: number;
  follows: boolean;
  rules: AlertRules<FullLook>;
  look: FullLook | null;
  coded: CodedAlerts;
}
/** The ones drawn by code of the streamer; a kind that is here does not follow the others. */
export interface CodedAlerts {
  all: Coded | null;
  kinds: Partial<Record<AlertKind, Coded | null>>;
}

export interface AlertsView {
  style(options: AlertOptions): void;
  push(alert: StreamAlert): void;
  /** Keeps one alert on screen for the preview. */
  hold(alert: StreamAlert, how: Showing): void;
  /**
   * Takes the one that is held off the screen and brings it back, when code of the streamer draws it.
   * False when it does not.
   */
  exit(): boolean;
}
/** `quiet` plays the entrance without the sound. */
export type Showing = "still" | "quiet" | "aloud";

const GREEN = "#34d399";
const BRASS = "#ffb323";
const BLUE = "#5eb0ef";
const TOMATO = "#ff5a3c";
const CYAN = "#3ad1c8";

/** Emoji, colour and whether the amount is money. */
export const ALERT_KINDS: Record<
  AlertKind,
  { emoji: string; color: string; money?: true; counts?: true }
> = {
  follow: { emoji: "🎉", color: GREEN },
  sub: { emoji: "⭐", color: BRASS },
  resub: { emoji: "⭐", color: BRASS },
  subgift: { emoji: "🎁", color: BRASS, counts: true },
  member: { emoji: "🌟", color: BRASS },
  bits: { emoji: "💎", color: CYAN, counts: true },
  tip: { emoji: "💰", color: GREEN, money: true },
  superchat: { emoji: "💬", color: BLUE, money: true },
  raid: { emoji: "🚀", color: TOMATO, counts: true },
  kicks: { emoji: "🟩", color: GREEN, counts: true },
  gift: { emoji: "🎀", color: BRASS },
  reward: { emoji: "🎟️", color: CYAN },
  upgrade: { emoji: "⏫", color: BRASS },
  payforward: { emoji: "🤝", color: TOMATO },
  streak: { emoji: "🔥", color: TOMATO },
  charity: { emoji: "💚", color: GREEN, money: true },
  milestone: { emoji: "🏆", color: BRASS },
};
export const KINDS = Object.keys(ALERT_KINDS) as AlertKind[];

/** Streamers write the placeholders in the language of their app. */
const PLACEHOLDERS: Record<string, "name" | "amount" | "item"> = {
  name: "name",
  nome: "name",
  nombre: "name",
  amount: "amount",
  valor: "amount",
  cantidad: "amount",
  item: "item",
};

function formatAmount(n: number | undefined, lang: Locale): string {
  if (n == null || Number.isNaN(n)) return "";
  if (Number.isInteger(n)) return String(n);
  return lang === "en" ? n.toFixed(2) : n.toFixed(2).replace(".", ",");
}

interface Phrase {
  template: string;
  vars: Record<"name" | "amount" | "item", string>;
  note: string;
}

/** What the alert says, before anything is drawn. */
export function alertPhrase(
  a: StreamAlert & { count?: number },
  lang: Locale,
  say: Say,
  custom?: string,
): Phrase {
  const kind = a.kind;
  const amount = formatAmount(
    typeof a.amount === "number" ? a.amount : Number(a.amount ?? NaN),
    lang,
  );
  const title = a.title ?? "";
  const currency = (a.currency ?? "").trim();
  const money = currency
    ? `${currency === "BRL" ? "R$" : currency} ${amount}`
    : amount;
  const many = Number(a.amount) > 1;
  const vars = {
    name: a.user || say("overlay.alert.someone"),
    amount:
      kind === "raid"
        ? amount || say("overlay.alert.crew")
        : kind === "streak"
          ? amount || say("overlay.alert.several")
          : kind === "subgift"
            ? amount || "1"
            : ALERT_KINDS[kind]?.money
              ? money
              : amount,
    item:
      title ||
      (kind === "gift"
        ? say("overlay.alert.gift.item")
        : kind === "reward"
          ? say("overlay.alert.reward.item")
          : ""),
  };
  let note = "";
  if (kind === "resub" && many)
    note = say("overlay.alert.months", { count: amount });
  else if (kind === "charity" || kind === "kicks") note = title;
  else if (kind === "superchat" && a.image) note = title;

  let template: string;
  if ((a.count ?? 1) > 1)
    template = say("overlay.alert.followers", { count: a.count! });
  else if (custom?.trim()) template = custom;
  else if (kind === "subgift")
    template = say(
      many ? "overlay.alert.subgift.other" : "overlay.alert.subgift.one",
    );
  else if (kind in ALERT_KINDS) template = say(`overlay.alert.${kind}`);
  else {
    template = "{name}";
    note = kind;
  }
  return { template, vars, note };
}

/** A picture of the streamer that is loaded and can be drawn at once. */
interface Figure {
  file: string;
  address: string;
  node: HTMLImageElement | HTMLVideoElement;
}

/** The phrase with its words in a single language, for code that does not know the others. */
const canonical = (template: string) =>
  template.replace(/\{(\w+)\}/g, (whole, word: string) => {
    const slot = PLACEHOLDERS[word.toLowerCase()];
    return slot ? `{${slot}}` : whole;
  });

/** Longer than this and the alert goes up with its emoji. */
const PATIENCE = 1500;
const wait = (ms: number) =>
  new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

export function createAlerts(
  body: HTMLElement,
  lang: Locale,
  shelf?: Shelf,
  setting?: Omit<Setting, "host" | "lang">,
): AlertsView {
  addStyle(body, alertsCss + boxCss);
  const stands = createStands("alerts", { host: body, lang, ...setting });
  const say = wordsIn(lang);
  const stage = el("div");
  stage.id = "stage";
  body.append(stage);

  let options: AlertOptions;
  /** Paints the alert on screen, whose kind may have a style of its own. */
  let painter: Painter | null = null;
  let current: {
    alert: StreamAlert;
    box: HTMLElement;
    figure: Figure | null;
  } | null = null;
  /** On the screen in a page of its own, instead of in a box of Corneta's. */
  let stand: { alert: StreamAlert; page: Stand } | null = null;
  /** The last one a preview asked for. */
  let held: StreamAlert | null = null;
  let stopParty = () => {};
  let stopSound = () => {};
  /** Counts the alerts asked for, so a slow picture cannot bring an older one back. */
  let turn = 0;

  /** What was chosen for this alert, with what changes when its amount is a big one. */
  function rule({ kind, amount }: StreamAlert): AlertChange<FullLook> {
    const { big, ...usual } = options.rules[kind] ?? {};
    return big && Number(amount) >= big.from ? { ...usual, ...big } : usual;
  }
  const wanted = (a: StreamAlert) => {
    const { off, min } = options.rules[a.kind] ?? {};
    if (off || (a.kind === "follow" && !options.follows)) return false;
    return !min || a.amount == null || Number(a.amount) >= min;
  };
  /** The look, with what this kind of alert has of its own. */
  function lookOf(a: StreamAlert, look: FullLook): FullLook {
    const { party, enter: way } = rule(a);
    return { ...look, ...(party && { party }), ...(way && { enter: way }) };
  }

  function dress(look: FullLook | null) {
    painter = look && createPainter(look, "alerts");
    stage.removeAttribute("style");
    for (const mark of Object.keys(stage.dataset)) delete stage.dataset[mark];
    stage.style.fontSize = `${(16 * options.scale * (look?.size ?? 100)) / 100}px`;
    if (!painter) return;
    stage.dataset.look = "";
    applyStyle(stage, painter.root);
  }

  function headline({ template, vars }: Phrase): HTMLElement {
    const head = el("div", "head");
    template.split(/\{(\w+)\}/).forEach((part, i) => {
      const slot = i % 2 ? PLACEHOLDERS[part.toLowerCase()] : undefined;
      if (slot === "name") head.append(name(vars.name));
      else if (slot === "amount" && painter)
        head.append(el("span", "amount", vars.amount));
      else head.append(slot ? vars[slot] : i % 2 ? `{${part}}` : part);
    });
    // Letters in separate text nodes lose the spacing the font gives to each pair.
    head.normalize();
    return head;
  }

  const name = (user: string): HTMLElement =>
    painter
      ? nameOf(user, painter.look, { tag: "b", special: true })
      : el("b", "", user);

  async function load(a: StreamAlert): Promise<Figure | null> {
    const { image: file } = rule(a);
    const type = mediaKind(file);
    if (!shelf || !file || !type || type === "audio") return null;
    const address = await shelf.open(file);
    if (!address) return null;
    const node = el(type === "video" ? "video" : "img");
    const ready = new Promise<boolean>((resolve) => {
      node.addEventListener("error", () => resolve(false));
      node.addEventListener(type === "video" ? "canplay" : "load", () =>
        resolve(true),
      );
    });
    if (node instanceof HTMLVideoElement) {
      node.muted = true;
      node.loop = true;
      node.playsInline = true;
    } else node.alt = "";
    node.src = address;
    if (await ready) return { file, address, node };
    shelf.close(address);
    return null;
  }

  /** `late` gets the one that came when nobody was waiting any more. */
  async function figureOf(
    a: StreamAlert,
    late: (figure: Figure) => void = drop,
  ): Promise<Figure | null> {
    const loading = load(a).catch(() => null);
    const figure = await Promise.race([loading, wait(PATIENCE)]);
    if (!figure) void loading.then((figure) => figure && late(figure));
    return figure;
  }

  function drop(figure: Figure | null | undefined) {
    if (!figure) return;
    figure.node.remove();
    figure.node.removeAttribute("src");
    shelf?.close(figure.address);
  }

  const emojiOf = (a: StreamAlert) =>
    rule(a).emoji || (ALERT_KINDS[a.kind]?.emoji ?? "📣");

  function sign(a: StreamAlert, figure: Figure | null): HTMLElement | "" {
    if (figure) return el("div", "figure", figure.node);
    if (!painter) return el("div", "emoji", emojiOf(a));
    if (!painter.look.iconSize) return "";
    const icon = el("div", "emoji", el("i", "", emojiOf(a)));
    icon.dataset.frame = painter.look.iconFrame;
    return icon;
  }

  function build(a: StreamAlert, figure: Figure | null): HTMLElement {
    const look = painter?.look;
    const preset = ALERT_KINDS[a.kind];
    const { text, color, size } = rule(a);
    const phrase = alertPhrase(a, lang, say, text);
    const own = color ?? preset?.color ?? BRASS;

    const said = a.fragments?.length || a.message;
    const message = said
      ? el(
          "div",
          "msg",
          ...fragmentNodes({ text: a.message, fragments: a.fragments }),
        )
      : phrase.note
        ? el("div", "msg", phrase.note)
        : "";
    const art = httpsUrl(a.image);
    const label = look && !look.alertPlatform ? "" : (a.platform ?? "");
    const plat = label ? el("div", "plat", label) : "";

    const box = el("div", "alert");
    Object.assign(box.dataset, { kind: a.kind, platform: a.platform ?? "" });
    const strip =
      look &&
      look.alertLayout !== "tag" &&
      (look.shape === "window" || (look.shape === "card" && plat));
    const words = el(
      "div",
      "body",
      headline(phrase),
      message,
      art ? picture(art, a.title ?? "", "art") : "",
      strip ? "" : plat,
    );
    if (!look) {
      box.style.setProperty("--accent", own);
      box.append(sign(a, figure), words);
      return box;
    }
    // What the person wrote is smaller, and has to be read.
    paintInk(words.firstElementChild as HTMLElement, look);
    if (message)
      dance(
        message.querySelectorAll<HTMLElement>(".emote, .stack"),
        look.emoteMotion,
      );
    const icon = sign(a, figure);
    const accent = color || look.alertColor === "kind" ? own : undefined;
    const style = painter!.box({ accent, platform: platformColor(a.platform) });
    box.classList.add("ov-box");
    Object.assign(box.dataset, {
      layout: look.alertLayout,
      picture: look.pictureShape,
      said: said ? look.msgStyle : "plain",
    });
    applyStyle(box, style);
    if (size && size !== 100) box.style.fontSize = `${size / 100}em`;
    if (icon) dance([icon.firstElementChild as HTMLElement], look.iconMotion);
    const timer = look.timer === "none" ? undefined : el("i", "ov-timer");
    if (timer) timer.dataset.at = look.timer;
    box.append(
      ...backdrop(box, painter!, style, {
        timer,
        ...(icon &&
          look.alertLayout === "split" && {
            block: { of: icon, side: "left" as const },
          }),
      }),
    );
    if (strip) {
      box.dataset.strip = "";
      box.append(el("div", "ov-bar", plat));
    }
    box.append(icon, words);
    // A video plays its sound, so there is only one of it.
    const once = figure?.node instanceof HTMLVideoElement;
    if (icon && look.alertLayout === "both" && !once)
      box.append(icon.cloneNode(true));
    return box;
  }

  function party(a: StreamAlert, box: HTMLElement) {
    if (!painter) return;
    const look = lookOf(a, painter.look);
    const main = rule(a).color ?? look.accent;
    stopParty();
    stopParty = celebrate(stage, look, box, {
      colors: [...palette(main, look.accent2), "#ffffff"],
      emoji: emojiOf(a),
    });
  }

  function ring(a: StreamAlert, figure: Figure | null) {
    stopSound();
    stopSound = () => {};
    const { sound: asked, volume: own = 100 } = rule(a);
    if (!options.sound || asked === "none") return;
    const volume = Math.min(100, (options.volume * own) / 100);
    if (asked === "video" && figure?.node instanceof HTMLVideoElement) {
      figure.node.loop = false;
      figure.node.volume = volume / 100;
      figure.node.muted = false;
      return;
    }
    // A video that could not be read has no sound either.
    const sound = asked && asked !== "video" ? asked : options.sound;
    const file = soundFile(sound);
    if (!file) return playSound(isMade(sound) ? sound : "chime", volume);
    let stopped = false;
    let stop = () => {};
    stopSound = () => {
      stopped = true;
      stop();
    };
    void (async () => {
      const address = (await shelf?.open(file)) ?? null;
      if (stopped) return address && shelf?.close(address);
      if (address) stop = playAddress(address, volume, shelf!.close);
      else playSound("chime", volume);
    })();
  }

  function show(a: StreamAlert, figure: Figure | null): HTMLElement {
    dress(rule(a).look ?? options.look);
    const box = build(a, figure);
    stage.append(box);
    if (figure?.node instanceof HTMLVideoElement)
      figure.node.play().catch(() => {});
    current = { alert: a, box, figure };
    return box;
  }

  function takeDown() {
    stand?.page.close();
    stand = null;
    if (!current) return;
    current.box.remove();
    drop(current.figure);
    current = null;
  }

  const lasting = (a: StreamAlert) => (rule(a).secs ?? options.seconds) * 1000;

  function play(a: StreamAlert, box: HTMLElement) {
    if (painter) {
      const look = lookOf(a, painter.look);
      enter(box, look);
      idle(box, look);
      reveal([...box.querySelectorAll<HTMLElement>(".head, .msg")], look);
      count(a, box);
      return;
    }
    // Commit the initial style before triggering the entrance transition.
    void box.offsetWidth;
    box.classList.add("in");
  }

  const codedOf = ({ kind }: StreamAlert): Coded | null => {
    const { all, kinds } = options.coded;
    return kind in kinds ? kinds[kind]! : all;
  };

  /** Puts an alert up in a page of the streamer's code; `loud` when its video is the sound. */
  async function raise(a: StreamAlert, coded: Coded, quiet?: boolean) {
    const { image: file, sound, volume = 100, text, color } = rule(a);
    const kind = mediaKind(file);
    const data =
      shelf && file && (kind === "image" || kind === "video")
        ? await Promise.race([shelf.read(file), wait(PATIENCE)])
        : null;
    const { template, vars, note } = alertPhrase(a, lang, say, text);
    const loud = !!data && kind === "video" && sound === "video";
    const shown: ShownAlert = {
      alert: a,
      phrase: canonical(template),
      vars,
      note,
      emoji: emojiOf(a),
      color: color ?? ALERT_KINDS[a.kind]?.color ?? BRASS,
      seconds: lasting(a) / 1000,
      ...(data && { picture: { data, kind: kind as "image" | "video" } }),
      ...(loud &&
        options.sound && {
          volume: Math.min(100, (options.volume * volume) / 100) / 100,
        }),
    };
    return {
      page: stands.raise(coded, { do: "alert", shown }, quiet),
      loud,
    };
  }

  async function performCoded(a: StreamAlert, coded: Coded) {
    const { page, loud } = await raise(a, coded);
    await page.up;
    if (loud) stopSound();
    else ring(a, null);
    await wait(lasting(a));
    stopSound();
    await page.leave();
  }

  /** Up already, without coming in. */
  function settled(box: HTMLElement) {
    if (painter) idle(box, painter.look);
    else box.classList.add("in");
  }

  /** The bar that empties while the alert is up. */
  function count(a: StreamAlert, box: HTMLElement) {
    box
      .querySelector<HTMLElement>(".ov-timer")
      ?.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
        duration: lasting(a),
        fill: "forwards",
      });
  }

  type Waiting = StreamAlert & { arrival: number; count?: number };
  const queue: Waiting[] = [];
  let showing = false;

  function push(a: StreamAlert) {
    if (!a || typeof a !== "object" || !a.kind || !wanted(a)) return;
    const now = Date.now();
    if (a.kind === "follow") {
      const group = queue.find(
        (item) =>
          item.kind === "follow" &&
          item.platform === a.platform &&
          now - item.arrival < 15000,
      );
      if (group) {
        group.count = (group.count ?? 1) + 1;
        return;
      }
    }
    const item: Waiting = { ...a, arrival: now };
    if (a.kind === "follow") queue.push(item);
    else {
      const first = queue.findIndex(({ kind }) => kind === "follow");
      queue.splice(first < 0 ? queue.length : first, 0, item);
    }
    if (queue.length > 64) queue.pop();
    if (!showing) next();
  }

  function next() {
    let a = queue.shift();
    while (a?.kind === "follow" && Date.now() - a.arrival > 30000)
      a = queue.shift();
    showing = !!a;
    if (!a) return;
    const alert = a;
    const coded = codedOf(alert);
    if (coded) {
      const over = () => void setTimeout(next, 250);
      void performCoded(alert, coded).then(over, over);
      return;
    }
    // Without a picture nothing has to be waited for, not even one turn of the page.
    if (rule(alert).image)
      void figureOf(alert).then((figure) => perform(alert, figure));
    else perform(alert, null);
  }

  function perform(alert: StreamAlert, figure: Figure | null) {
    const box = show(alert, figure);
    play(alert, box);
    party(alert, box);
    ring(alert, figure);
    setTimeout(() => {
      // A change of look replaces the box while it is up.
      const { box: last } = current!;
      last.classList.remove("in");
      stopSound();
      const exit = painter && leave(last, painter.look).effect?.getTiming();
      setTimeout(
        () => {
          takeDown();
          setTimeout(next, 250 + (painter?.look.pause ?? 0) * 1000);
        },
        exit ? Number(exit.duration) : 480,
      );
    }, lasting(alert));
  }

  /** Files the rules mention, read before an alert needs them. */
  function filesOf({ sound, rules }: AlertOptions): string[] {
    const named = Object.values(rules)
      .flatMap((usual) => [usual, usual.big ?? {}])
      .flatMap(({ image, sound: own }) => [image, soundFile(own)]);
    return [soundFile(sound), ...named].filter(
      (file): file is string => !!file && !!mediaKind(file),
    );
  }

  async function holdCoded(
    alert: StreamAlert,
    coded: Coded,
    how: Showing,
    mine: number,
  ) {
    const { page, loud } = await raise(alert, coded, how !== "aloud");
    await page.up;
    if (mine !== turn) return page.close();
    takeDown();
    stand = { alert, page };
    if (how === "aloud" && !loud) ring(alert, null);
    else stopSound();
  }

  async function hold(alert: StreamAlert, how: Showing) {
    const mine = ++turn;
    held = alert;
    const coded = codedOf(alert);
    if (coded) return holdCoded(alert, coded, how, mine);
    const put = (figure: Figure | null) => {
      if (mine !== turn) return drop(figure);
      takeDown();
      const box = show(alert, figure);
      if (how === "still") return settled(box);
      play(alert, box);
      party(alert, box);
      if (how === "aloud") ring(alert, figure);
      else stopSound();
    };
    // Whoever is choosing a picture has to see it, however long it takes.
    put(rule(alert).image ? await figureOf(alert, put) : null);
  }

  return {
    push,
    style(updated) {
      options = updated;
      shelf?.keep(filesOf(updated));
      body.dataset.pos = updated.position;
      const { all, kinds } = updated.coded;
      stands.keepReady(
        !setting?.quiet && [all, ...Object.values(kinds)].some(Boolean),
      );
      const coded = held && codedOf(held);
      if (held && (coded || stand)) {
        if (!coded || stand?.alert !== held || !stand.page.dress(coded))
          void hold(held, "still");
        return;
      }
      if (!current) return dress(updated.look);
      const { alert, box, figure } = current;
      const fresh = show(alert, figure);
      box.replaceWith(fresh);
      settled(fresh);
    },
    hold: (alert, how) => void hold(alert, how),
    exit() {
      if (!stand) return false;
      const { alert, page } = stand;
      stand = null;
      void page
        .leave()
        .then(() => setTimeout(() => void hold(alert, "still"), 350));
      return true;
    },
  };
}
