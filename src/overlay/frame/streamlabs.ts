/** Runs a theme made for Streamlabs, giving it the page, the names and the events it expects. */
import animations from "animate.css/animate.min.css?inline";
import jQuery from "jquery";
import type { ChatDelete, ChatMessage } from "../../lib/types";
import type { Dress, Line, Scene, ShownAlert } from "../code/protocol";
import { VARIABLES } from "../code/slots";
import { THEME } from "../code/theme";
import { palette, pick } from "../color";
import { cssColor, el, httpsUrl, picture } from "../dom";
import { fontStack } from "../fonts";
import { letters } from "../letters";
import { badgeImage, pictureOf } from "./art";
import { EASINGS } from "./easings";
import { alertEvent, alertSlots, chatEvent, removalEvent } from "./events";
import { trackExtras } from "./extras";
import { asScript, fill, put, type Slot } from "./fill";
import { runCode, runScripts, scriptsIn, splitLibraries } from "./scripts";
import { goOut, IDLE, putWhole, sheet, skipAhead, type Stage } from "./stage";
import baseCss from "./streamlabs.css?inline";

/** Listeners may be on the document or on the window. */
const tell = (name: string, detail?: object) =>
  document.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));

/** The page was already loaded when the theme came in, so what waits for that would never run. */
function pretendLoaded() {
  document.dispatchEvent(new Event("DOMContentLoaded", { bubbles: true }));
  window.dispatchEvent(new Event("load"));
  tell("onLoad");
}

/** Without a font of the streamer's choice, the theme and the browser have theirs. */
const worn = ({ wear }: Dress) =>
  `:root{${VARIABLES.ink}:${wear.ink};${VARIABLES.accent}:${wear.accent};--size:${wear.size}px` +
  `${wear.font && `;${VARIABLES.font}:${fontStack(wear.font)}`}}`;

const [MESSAGE, NOTE] = ["#alert-message", "#alert-user-message"].map((id) =>
  id.repeat(4),
);
/** Streamlabs writes these into the element itself, where only an `!important` of the theme wins. */
const picked = ({ wear: { font, chosen } }: Dress) =>
  `${MESSAGE},${NOTE}{${font && "font-family:var(--font);"}${chosen.ink ? "color:var(--text)" : ""}}` +
  (chosen.size
    ? `${MESSAGE}{font-size:var(--size)}${NOTE}{font-size:calc(var(--size)*.75)}`
    : "") +
  (chosen.accent ? `${MESSAGE} [data-token]{color:var(--color1)}` : "");

/** OBS adds this to every page, so a theme with a background of its own never showed it there. */
const OBS_CSS =
  "body{background-color:transparent;margin:0 auto;overflow:hidden}";

/** A message with its emotes put together the way themes style them. */
function messageNodes({
  text,
  fragments,
}: Pick<ChatMessage, "text" | "fragments">): (Node | string)[] {
  if (!fragments?.length) return [text ?? ""];
  return fragments.map(({ kind, text = "", url: raw, amount }) => {
    const url = kind === "link" ? null : httpsUrl(raw);
    if (!url) return text;
    if (kind === "gif" || kind === "sticker") return picture(url, text, "gif");
    const image = picture(url, text, "");
    if (kind === "cheer")
      return el("span", "cheer", image, String(amount ?? ""));
    const emote = el("span", "emote", image);
    emote.style.backgroundImage = `url("${url}")`;
    return emote;
  });
}

async function openChat(scene: Scene): Promise<Stage> {
  const rules = scene.chat!;
  let dressed: Dress = scene;
  const page = el("div");
  page.id = "custom_html";
  page.innerHTML = scene.html;
  document.body.append(page);
  const usual = el("div");
  usual.innerHTML = THEME.chat!.html;
  // Its author may have written a script or a template, and only the markup is there in both.
  const item = (page.querySelector("#chatlist_item") ??
    usual.querySelector("#chatlist_item"))!.innerHTML;
  /** Asked for each time, for a script may have put another one in its place. */
  const log = () => {
    const found = document.getElementById("log");
    if (found) return found;
    const made = el("div", "sl__chat__layout");
    made.id = "log";
    page.append(made);
    return made;
  };

  interface Kept {
    id: string;
    nodes: ChildNode[];
    timer?: number;
  }
  const kept = new Map<number, Kept>();
  const elementsOf = ({ nodes }: Kept) =>
    nodes.filter((node) => node instanceof HTMLElement);
  const extras = trackExtras();
  function drop(key: number) {
    const line = kept.get(key);
    if (!line) return;
    kept.delete(key);
    clearTimeout(line.timer);
    line.nodes.forEach(extras.takeAway);
  }

  function add({ key, message: m, age, still }: Line) {
    // Notices of the platform have nobody behind them, and Streamlabs does not show them.
    if (m.system) return;
    const id = m.nativeId ?? m.id;
    const color =
      cssColor(m.color) ??
      pick(m.author ?? "", palette(dressed.wear.accent, dressed.wear.accent2));
    const slots: Record<string, Slot> = {
      from: { text: m.author ?? "" },
      message: { text: m.text ?? "", nodes: () => messageNodes(m) },
      messageId: { text: id },
      color: { text: color, made: true },
    };
    const line = el("div");
    line.innerHTML = item;
    fill(line, (name) => slots[name]);
    if (rules.badges)
      for (const place of line.querySelectorAll(".badges"))
        place.append(...(m.badges ?? []).map(badgeImage));
    const entry: Kept = { id, nodes: [...line.childNodes] };
    kept.set(key, entry);
    extras.know(entry.nodes);
    log().append(...entry.nodes);
    if (still) for (const node of elementsOf(entry)) skipAhead(node, age);
    tell("onEventReceived", chatEvent(m));
    // The CSS of the theme fades it; what is left goes a moment later.
    if (rules.fadeSecs)
      entry.timer = window.setTimeout(
        () => drop(key),
        Math.max(0, rules.fadeSecs * 1000 - age) + 1000,
      );
  }

  await runScripts(scriptsIn(page));
  await runCode(scene.js);
  pretendLoaded();
  extras.know(log().childNodes);
  return {
    ...IDLE,
    dress: (next) => void (dressed = next),
    lines(added) {
      added.forEach(add);
      for (const key of [...kept.keys()].slice(0, -rules.max)) drop(key);
    },
    drop(keys: readonly number[], event?: ChatDelete) {
      const gone = keys.flatMap((key) => kept.get(key) ?? []);
      if (event) {
        for (const node of gone.flatMap(elementsOf))
          node.classList.add("deleted");
        tell(
          "onEventReceived",
          removalEvent(
            event,
            gone.map(({ id }) => id),
          ),
        );
      }
      keys.forEach(drop);
    },
    async leave() {
      const all = [...kept.values()].flatMap(elementsOf);
      await Promise.all(all.map((node) => goOut(node, () => {})));
      [...kept.keys()].forEach(drop);
    },
  };
}

/** The words of an alert, with the names and amounts apart for the theme to colour and move. */
function phraseNodes(
  { phrase, vars }: ShownAlert,
  motion: string,
): (Node | string)[] {
  return phrase.split(/\{(name|amount|item)\}/).map((part, i) => {
    if (i % 2 === 0) return part;
    const text = vars[part as keyof typeof vars];
    const token = el("span");
    token.dataset.token = part;
    if (motion === "none") token.append(text);
    else
      token.append(
        ...letters(text).map((letter, at) => {
          const one = el("span", `animated-letter ${motion}`, letter);
          one.style.animationDelay = `${at * 0.05}s`;
          return one;
        }),
      );
    return token;
  });
}

/** Smaller than anybody would show, in pixels. */
const TINY = 12;

/** Measures what the theme left to the settings that Streamlabs has around it. */
function settle(picture: HTMLImageElement | HTMLVideoElement) {
  for (const id of ["alert-message", "alert-user-message"]) {
    const words = document.getElementById(id);
    if (!words) continue;
    const { fontSize, display } = getComputedStyle(words);
    if (parseFloat(fontSize) < TINY) words.style.fontSize = "var(--size)";
    // In a row of boxes, the spaces between the words and the names would vanish.
    if (/flex|grid/.test(display))
      for (const node of words.childNodes)
        if (node.nodeType === 3)
          node.textContent = node.textContent!.replace(/^ | $/g, "\u00a0");
  }
  // Themes stretch a video over its place, which has no size without it.
  const place = picture.parentElement;
  if (picture instanceof HTMLVideoElement && place && !picture.offsetHeight)
    place.style.height = `min(${picture.videoHeight || 320}px,60vh)`;
}

function openAlert(scene: Scene): Stage {
  const { show, hide, letters: motion } = scene.motion;
  let box: HTMLElement | null = null;
  return {
    ...IDLE,
    async alert(shown) {
      const art = pictureOf(shown);
      const slots = alertSlots(shown);
      const { message: text = "", fragments = [] } = shown.alert;
      slots.set("messageTemplate", {
        ...slots.get("messageTemplate")!,
        nodes: () => phraseNodes(shown, motion),
      });
      for (const name of ["userMessage", "message"])
        slots.set(name, {
          ...slots.get(name)!,
          nodes: () =>
            text || fragments.length
              ? messageNodes({ text, fragments })
              : [shown.note],
        });
      slots.set("img", { text: "", nodes: () => [art.node] });
      slots.set("image", { text: art.url, url: art.url, made: true });

      const wrap = el("div");
      wrap.id = "wrap";
      wrap.innerHTML = scene.html;
      box = el("div", "hidden", wrap);
      box.id = "alert-box";
      document.body.classList.add("widget-AlertBox");
      fill(wrap, (name) => slots.get(name));
      const [libraries, scripts] = splitLibraries(scriptsIn(wrap));
      await runScripts(libraries);
      const up = box;
      await putWhole(up, () => document.body.append(up));
      settle(art.node);
      box.classList.remove("hidden");
      if (show !== "none") box.classList.add("animated", show);
      for (const video of box.querySelectorAll("video"))
        video.play().catch(() => {});
      await runScripts(scripts);
      await runCode(put(scene.js, (name) => slots.get(name), asScript));
      pretendLoaded();
      const event = alertEvent(shown);
      tell("onEventReceived", event);
      // Themes that Streamlabs shows inside a frame hear about the alert this way.
      window.dispatchEvent(
        new MessageEvent("message", {
          data: { type: "display", message: { message: event } },
        }),
      );
    },
    async leave() {
      const going = box;
      box = null;
      if (!going) return;
      if (hide !== "none")
        await goOut(going, () => {
          going.classList.remove(show);
          going.classList.add("animated", hide);
        });
      going.remove();
    },
  };
}

export async function openStreamlabs(scene: Scene): Promise<Stage> {
  Object.assign(window, { $: jQuery, jQuery });
  Object.assign(jQuery.easing, EASINGS);
  const dressed = (dress: Dress) =>
    animations + baseCss + worn(dress) + picked(dress);
  const base = sheet(dressed(scene));
  const own = sheet(scene.css);
  sheet(OBS_CSS);
  const stage =
    scene.surface === "chat" ? await openChat(scene) : openAlert(scene);
  return {
    ...stage,
    dress(next) {
      base(dressed(next));
      own(next.css);
      stage.dress(next);
    },
  };
}
