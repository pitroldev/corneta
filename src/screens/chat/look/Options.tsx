/** Draws any option of a look from what the engine says about it. */
import {
  ArrowUp,
  Ban,
  ChevronRight,
  Equal,
  Plus,
  Shuffle,
  Type,
  UserRound,
  WandSparkles,
} from "lucide-react";
import {
  createContext,
  useContext,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { Slider } from "../../../components/Slider";
import { Input } from "../../../components/ui";
import { useI18n, useT, type MessageKey } from "../../../lib/i18n";
import { draftInputProps, useDraft, type Draft } from "../../../lib/useDraft";
import { cn } from "../../../lib/utils";
import { codedWhole } from "../../../overlay/code/edit";
import { inkOn, palette } from "../../../overlay/color";
import { hasDemo } from "../../../overlay/demo";
import { change } from "../../../overlay/edit";
import { fontById, fontStack, localFamily } from "../../../overlay/fonts";
import {
  namesOf,
  OPTIONS,
  type FullLook,
  type Look,
  type LookKey,
  type Spec,
} from "../../../overlay/options";
import { texture } from "../../../overlay/textures";
import { isUseful } from "../../../overlay/useful";
import { CHAT_PROVIDERS } from "../../../platforms";
import { ColorPicker } from "./ColorPicker";
import { Chips, Field, Line, Swatch, Switch, Tiles } from "./controls";
import type { Patch } from "./history";
import { MediaField } from "./Media";
import { partsOf } from "./parts";
import { ShapeArt } from "./ShapeArt";
import { Shows } from "./Shows";
import { useStudio, type KeyOf, type Studio } from "./studio";

const one = (id: LookKey, value: unknown): Look => ({ [id]: value }) as Look;

/** What code of the streamer takes from the style editor when it draws the overlay by itself. */
const LENT: readonly LookKey[] = [
  ...(["accent", "accent2", "ink", "font", "size"] as const),
  ...(["nudgeX", "nudgeY", "margin"] as const),
];

/** Whether an option changes anything right now, counting what is outside the look. */
export function matters(
  id: LookKey,
  { look, surface, settings }: Pick<Studio, "look" | "surface" | "settings">,
): boolean {
  if (codedWhole(settings.overlayCode, surface)) {
    const own = surface === "chat" && settings.overlayCode.chat?.use === "html";
    if (!LENT.includes(id) && !(own && id === "width")) return false;
  }
  const rules = Object.values(settings.overlayAlertRules);
  if (surface === "alerts" && id.startsWith("party") && id !== "party")
    // A kind of alert can have a party when the others have none.
    return [look.party, ...rules.flatMap((r) => [r.party, r.big?.party])].some(
      (party) => party && isUseful(id, { ...look, party }, surface),
    );
  if (!isUseful(id, look, surface)) return false;
  switch (id) {
    case "leave":
    case "leaveSpeed":
      return surface !== "chat" || settings.overlayChatFadeSecs > 0;
    case "mark":
      return settings.overlayChatPlatform;
    case "badgeSize":
    case "badgeShape":
    case "badgePlace":
      return surface !== "chat" || settings.overlayChatBadges;
    case "pictureSize":
    case "pictureShape":
      return rules.some(({ image, big }) => image || big?.image);
    default:
      return true;
  }
}

/** The options of the list that do something. */
export function Options({ of }: { of: readonly LookKey[] }) {
  const studio = useStudio();
  return of
    .filter((id) => matters(id, studio))
    .map((id) => <Option key={id} id={id} />);
}

/** The values worth listing; without it, all of them. */
export const Wanted = createContext<((name: string) => boolean) | null>(null);

export function Option({ id }: { id: LookKey }) {
  switch (id) {
    case "shape":
      return <ShapeOption />;
    case "texture":
      return <TextureOption />;
  }
  const spec: Spec = OPTIONS[id];
  switch (spec.kind) {
    case "color":
    case "paint":
      return <PaintOption id={id as KeyOf<"color" | "paint">} />;
    case "choice":
      return <ChoiceOption id={id as KeyOf<"choice">} />;
    case "range":
      return spec.unit === "deg" && spec.step === TURN ? (
        <DirectionOption id={id as KeyOf<"range">} />
      ) : (
        <RangeOption id={id as KeyOf<"range">} />
      );
    case "flag":
      return <FlagOption id={id as KeyOf<"flag">} />;
    case "text":
      return <TextOption id={id as KeyOf<"text">} />;
    case "font":
      return <FontOption id={id as KeyOf<"font">} />;
    case "media":
      return <MediaOption id={id as KeyOf<"media">} />;
  }
}

/** Zero is a word wherever it means something else than a size. */
const ZEROS: Partial<Record<LookKey, MessageKey>> = {
  outline: "look.zero.none",
  border: "look.zero.none",
  innerLine: "look.zero.none",
  edge: "look.zero.none",
  pause: "look.zero.none",
  iconSize: "look.zero.none",
  lines: "look.zero.all",
  nameMax: "look.zero.whole",
  spacing: "look.zero.usual",
  nameSpacing: "look.zero.usual",
  wordSpacing: "look.zero.usual",
  tilt: "look.zero.straight",
  stickerTilt: "look.zero.straight",
  slant: "look.zero.straight",
};
/** Thickness has names: its number means nothing to who never drew a letter. */
const thickness = (weight: number) =>
  Math.ceil((weight - 100) / 200) * 200 + 100;

/** Options and their values as the streamer reads them. */
export function useWords() {
  const { t, fmt } = useI18n();
  const labelOf = (id: LookKey) => t(`look.opt.${id}` as MessageKey);
  const nameOf = (id: LookKey, value: string) =>
    t(
      (OPTIONS[id].kind === "paint"
        ? `look.paint.${value}`
        : `look.val.${namesOf(id)}.${value}`) as MessageKey,
    );
  const amountOf = (id: LookKey, n: number) => {
    const spec: Spec = OPTIONS[id];
    const zero = ZEROS[id];
    if (n === 0 && zero) return t(zero);
    if (spec.kind !== "range") return String(n);
    if (spec.unit === "deg" && spec.step === TURN)
      return t(`look.angle.${n}` as MessageKey);
    const number = fmt.num(n);
    switch (spec.unit) {
      case "weight":
        return t(`look.weight.${thickness(n)}` as MessageKey);
      case "count":
        return number;
      case "%":
      case "deg":
        return `${number}${spec.unit === "%" ? "%" : "°"}`;
      default:
        return `${number} ${spec.unit}`;
    }
  };
  const fontName = (id: LookKey, font: string) =>
    fontById(font)?.name ??
    localFamily(font) ??
    t(id === "font" ? "look.font.base" : "look.font.same");
  return { labelOf, nameOf, amountOf, fontName };
}

/** What an option is set to, short enough for the title of its group. */
export function Summary({ id }: { id: LookKey }) {
  const t = useT();
  const { look } = useStudio();
  const { nameOf, amountOf, fontName } = useWords();
  const spec: Spec = OPTIONS[id];
  const value = look[id];
  switch (spec.kind) {
    case "color":
    case "paint": {
      const token = String(value);
      if (token === "none" || token === "same") return nameOf(id, token);
      return (
        <span
          className="size-5 rounded-md border-2 border-border"
          style={{ background: backgroundOf(token, look) }}
        />
      );
    }
    case "choice":
      return <span className="truncate">{nameOf(id, String(value))}</span>;
    case "range":
      return amountOf(id, Number(value));
    case "flag":
      return t(value ? "look.on" : "look.off");
    case "font":
      return <span className="truncate">{fontName(id, String(value))}</span>;
    case "text":
      return String(value).trim() || t("look.zero.none");
    case "media":
      return value ? t("look.media.chosen") : t("look.zero.none");
  }
}

function useOption(id: LookKey) {
  const studio = useStudio();
  const { labelOf, nameOf } = useWords();
  return {
    ...studio,
    label: labelOf(id),
    named: (value: string) => nameOf(id, value),
    onReset: id in studio.own ? () => studio.reset([id]) : undefined,
  };
}

/** What only shows when something moves plays as soon as it changes. */
const MOVING = [...partsOf("motion"), ...partsOf("party")].flatMap(
  ({ keys }) => keys,
);
function show(id: LookKey, { play, leave }: Studio) {
  if (id === "leave" || id === "leaveSpeed") leave();
  else if (MOVING.includes(id)) play({ quiet: true });
}

/** Lists that open with the way to turn the thing off, though it is not how Corneta comes. */
const OFF_FIRST: readonly LookKey[] = [
  "shadow",
  "enter",
  "leave",
  "numberMotion",
];
const CASES: Partial<Record<string, string>> = {
  none: "Aa",
  upper: "AA",
  lower: "aa",
  title: "Aa Aa",
  small: "Aᴀ",
};

/** The values of an option in the order they are listed. */
export const valuesOf = (id: KeyOf<"choice">): readonly string[] => {
  const { values } = OPTIONS[id];
  return OFF_FIRST.includes(id) ? [...new Set(["none", ...values])] : values;
};

function useValues(id: KeyOf<"choice">, named: (value: string) => string) {
  const wanted = useContext(Wanted);
  const listed = valuesOf(id);
  const found = wanted && listed.filter((value) => wanted(named(value)));
  return found?.length ? found : listed;
}

function ChoiceOption({ id }: { id: KeyOf<"choice"> }) {
  const option = useOption(id);
  const { look, label, named, onReset, set } = option;
  const cases = id === "caps" || id === "nameCaps";
  const options = useValues(id, named).map((value) => ({
    value,
    label: named(value),
    short: cases ? CASES[value] : undefined,
  }));
  const pick = (value: string) => {
    set(one(id, value));
    show(id, option);
  };
  const moves = hasDemo(id);
  return (
    <Field
      label={label}
      value={moves ? named(look[id]) : undefined}
      onReset={onReset}
    >
      {moves ? (
        <Shows id={id} options={options} value={look[id]} onPick={pick} />
      ) : (
        <Chips options={options} value={look[id]} onPick={pick} />
      )}
    </Field>
  );
}

function RangeOption({ id }: { id: KeyOf<"range"> }) {
  const option = useOption(id);
  const { look, label, onReset, set, sketchLook } = option;
  const { amountOf } = useWords();
  const spec: Spec = OPTIONS[id];
  let { min, max }: { min: number; max: number } = OPTIONS[id];
  if (spec.kind === "range" && spec.unit === "weight") {
    const font = (id === "nameWeight" && look.nameFont) || look.font;
    [min, max] = fontById(font)?.weights ?? [min, max];
  }
  return (
    <Amount
      label={label}
      value={look[id]}
      min={min}
      max={max}
      step={OPTIONS[id].step}
      text={(n) => amountOf(id, n)}
      onReset={onReset}
      onPreview={(next) => sketchLook(next === null ? null : one(id, next))}
      onChange={(next) => {
        set(one(id, next), id);
        show(id, option);
      }}
    />
  );
}

/** A slider with its value in words beside the label. */
export function Amount({
  label,
  value,
  min,
  max,
  step = 1,
  text,
  onReset,
  onPreview,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  text: (value: number) => string;
  onReset?: () => void;
  onPreview: (value: number | null) => void;
  onChange: (value: number) => void;
}) {
  const [dragged, setDragged] = useState<number | null>(null);
  const now = Math.min(max, Math.max(min, value));
  return (
    <Field label={label} value={text(dragged ?? now)} onReset={onReset}>
      <Slider
        value={now}
        min={min}
        max={max}
        step={step}
        showValue={false}
        formatValue={text}
        onPreview={(next) => {
          setDragged(next);
          onPreview(next);
        }}
        onChange={onChange}
        aria-label={label}
      />
    </Field>
  );
}

/** An amount kept outside the look. */
export function SettingAmount({
  patch,
  ...rest
}: Omit<Parameters<typeof Amount>[0], "onReset" | "onPreview" | "onChange"> & {
  patch: (value: number) => Patch;
}) {
  const { save, sketch } = useStudio();
  return (
    <Amount
      {...rest}
      onPreview={(next) => sketch(next === null ? null : patch(next))}
      onChange={(next) => save(patch(next), rest.label)}
    />
  );
}

function FlagOption({ id }: { id: KeyOf<"flag"> }) {
  const { look, label, set } = useOption(id);
  return (
    <Switch
      label={label}
      on={look[id]}
      onChange={(next) => set(one(id, next))}
    />
  );
}

/** For a text field whose words show in the preview while they are typed. */
export function sketchProps(
  draft: Draft<string>,
  sketch: (text: string | null) => void,
) {
  const props = draftInputProps(draft);
  return {
    ...props,
    onChange(e: ChangeEvent<HTMLInputElement>) {
      props.onChange(e);
      sketch(e.target.value);
    },
    onBlur() {
      sketch(null);
      draft.flush();
    },
  };
}

/** Drawings for who does not know how to type one. */
const SIGNS: Partial<Record<LookKey, readonly string[]>> = {
  sticker: [
    ...["👑", "🔥", "💜", "⭐", "🎮", "🐸", "🍀"],
    ...["👻", "🎧", "🚀", "💀", "🌈", "🐱", "🍕"],
  ],
  hostSign: ["👑", "🎙️", "🎬", "⭐", "🔥", "🦁"],
  modSign: ["🛡️", "⚔️", "🔨", "👮", "🗡️", "🤖"],
  vipSign: ["💎", "🌟", "🎩", "🦄", "🏆", "💜"],
  subSign: ["💜", "⭐", "🎉", "🐾", "🍕", "🚀"],
  newSign: ["👋", "🌱", "🐣", "✨", "🆕", "🎈"],
};

function TextOption({ id }: { id: KeyOf<"text"> }) {
  const { look, label, onReset, set, sketchLook } = useOption(id);
  const draft = useDraft(look[id], (next) => set(one(id, next)));
  const signs = SIGNS[id];
  const field = (
    <Input
      {...sketchProps(draft, (text) =>
        sketchLook(text === null ? null : one(id, text)),
      )}
      maxLength={OPTIONS[id].max}
      spellCheck={false}
      aria-label={label}
      className={cn(
        "text-center font-bold",
        signs ? "col-span-2 h-full px-1" : "h-9 w-20",
      )}
    />
  );
  if (!signs) return <Line label={label}>{field}</Line>;
  return (
    <Field label={label} onReset={onReset}>
      <div className="grid grid-cols-8 gap-1">
        {signs.map((sign) => (
          <button
            key={sign}
            type="button"
            aria-pressed={sign === look[id]}
            onClick={() => set(one(id, sign === look[id] ? "" : sign))}
            className={cn(
              "grid aspect-square place-items-center rounded-md text-base",
              sign === look[id]
                ? "bg-brass"
                : "bg-surface-2 hover:bg-surface-3",
            )}
          >
            {sign}
          </button>
        ))}
        {field}
      </div>
    </Field>
  );
}

const TURN = 45;
const TURNS = Array.from({ length: 8 }, (_, i) => i * TURN);

function DirectionOption({ id }: { id: KeyOf<"range"> }) {
  const { look, label, onReset, set } = useOption(id);
  const { amountOf } = useWords();
  return (
    <Field label={label} value={amountOf(id, look[id])} onReset={onReset}>
      <div className="grid grid-cols-8 gap-1.5">
        {TURNS.map((angle) => {
          const on = angle === look[id];
          return (
            <button
              key={angle}
              type="button"
              aria-pressed={on}
              aria-label={amountOf(id, angle)}
              data-on-brass={on ? "" : undefined}
              onClick={() => set(one(id, angle))}
              className={cn(
                "grid h-8 place-items-center rounded-md transition-colors",
                on
                  ? "bg-brass text-brass-ink"
                  : "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
              )}
            >
              <ArrowUp
                className="size-4"
                style={{ rotate: `${angle}deg` }}
                aria-hidden
              />
            </button>
          );
        })}
      </div>
    </Field>
  );
}

function ShapeOption() {
  const { look, label, named, onReset, set, surface } = useOption("shape");
  return (
    <Field label={label} value={named(look.shape)} onReset={onReset}>
      <Tiles
        options={(useValues("shape", named) as FullLook["shape"][])
          // One box around every message only makes sense where there is a list of them.
          .filter((shape) => shape !== "panel" || surface === "chat")
          .map((shape) => ({
            value: shape,
            label: named(shape),
            art: <ShapeArt shape={shape} />,
          }))}
        value={look.shape}
        onPick={(shape) => set({ shape })}
      />
    </Field>
  );
}

function TextureOption() {
  const { look, label, named, onReset, set } = useOption("texture");
  return (
    <Field label={label} value={named(look.texture)} onReset={onReset}>
      <Tiles
        options={(useValues("texture", named) as FullLook["texture"][]).map(
          (name) => ({
            value: name,
            label: named(name),
            art:
              name === "none" ? (
                <Ban className="size-4" aria-hidden />
              ) : (
                <span
                  className="size-full text-[17px]"
                  style={{
                    background: texture(name, "#c6b69b", 60).layers.join(","),
                  }}
                />
              ),
          }),
        )}
        value={look.texture}
        onPick={(next) => set({ texture: next })}
      />
    </Field>
  );
}

const PEOPLE = ["#ff7f50", "#53fc18", "#5eb0ef", "#ff4e45", "#c084fc"];
const wheel = (colors: readonly string[]) => {
  const share = 100 / colors.length;
  return `conic-gradient(${colors
    .map((color, i) => `${color} ${i * share}% ${(i + 1) * share}%`)
    .join(",")})`;
};

/** Stands for the colours that depend on what is on screen. */
const TOKEN_ART: Partial<Record<string, typeof Type>> = {
  "": WandSparkles,
  auto: WandSparkles,
  none: Ban,
  same: Equal,
  person: UserRound,
  palette: Shuffle,
  ink: Type,
  name: UserRound,
};

function backgroundOf(token: string, { accent, accent2 }: FullLook): string {
  switch (token) {
    case "accent":
      return accent;
    case "accent2":
      return accent2;
    case "white":
      return "#ffffff";
    case "light":
      return "#fff7e8";
    case "black":
    case "dark":
      return "#0e0b06";
    case "clear":
      return "linear-gradient(90deg,#c6b69b,transparent)";
    case "platform":
      return wheel(CHAT_PROVIDERS.slice(0, 4).map(({ color }) => color));
    case "person":
      return wheel(PEOPLE);
    case "palette":
      return wheel(palette(accent, accent2).slice(0, 5));
    case "":
    case "auto":
    case "none":
    case "same":
    case "ink":
    case "name":
      return "var(--color-surface-3)";
    default:
      return token;
  }
}

function PaintOption({ id }: { id: KeyOf<"color" | "paint"> }) {
  const { look, label, named, onReset, set, sketchLook } = useOption(id);
  const spec: Spec = OPTIONS[id];
  return (
    <Paint
      label={label}
      value={look[id]}
      tokens={spec.kind === "paint" ? spec.values : []}
      named={named}
      onReset={onReset}
      onPreview={(hex) => sketchLook(hex ? one(id, hex) : null)}
      onChange={(next) => set(one(id, next), id)}
    />
  );
}

/** Colours to choose from, by name or as swatches, and the picker for any other. */
export function Paint({
  label,
  value,
  tokens,
  named,
  onReset,
  onPreview,
  onChange,
}: {
  label: string;
  value: string;
  tokens: readonly string[];
  /** What to call a token; a colour code among them has none. */
  named: (token: string) => string;
  onReset?: () => void;
  onPreview: (hex: string | null) => void;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const { look } = useStudio();
  const [open, setOpen] = useState(false);
  const other = !tokens.includes(value);
  const now = backgroundOf(value, look);
  return (
    <Field
      label={label}
      value={other ? t("look.colors.custom") : named(value)}
      onReset={onReset}
    >
      <div
        className={cn(
          "grid gap-1.5 py-0.5",
          // The last one would be alone on a second row.
          tokens.length === 8 ? "grid-cols-9" : "grid-cols-8",
        )}
      >
        {tokens.map((token) => {
          const Art = TOKEN_ART[token];
          return (
            <Swatch
              key={token}
              label={named(token)}
              background={backgroundOf(token, look)}
              className="aspect-square"
              on={token === value}
              onClick={() => {
                onChange(token);
                setOpen(false);
              }}
            >
              {Art && (
                <Art
                  className="size-[18px] rounded-full bg-night p-0.5 text-white"
                  aria-hidden
                />
              )}
            </Swatch>
          );
        })}
        <Swatch
          label={t("look.colors.custom.open")}
          background={other ? value : "var(--color-surface-2)"}
          className="aspect-square"
          on={other}
          expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Plus
            className="size-4"
            style={{ color: other ? inkOn(value) : undefined }}
            aria-hidden
          />
        </Swatch>
      </div>
      {open && (
        <ColorPicker
          value={now.startsWith("#") ? now : look.accent}
          onPreview={onPreview}
          onChange={onChange}
        />
      )}
    </Field>
  );
}

/** Leads to a list that takes the whole panel. */
export function Opener({
  label,
  opens,
  onReset,
  onClick,
  children,
}: {
  label: string;
  /** Where the keyboard comes back to. */
  opens: string;
  onReset?: () => void;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Field label={label} onReset={onReset}>
      <button
        type="button"
        data-opens={opens}
        onClick={onClick}
        className="flex h-11 items-center gap-2 rounded-md border-2 border-border bg-surface-2 px-3 text-left hover:border-brass"
      >
        {children}
        <ChevronRight className="size-4 text-ink-faint" aria-hidden />
      </button>
    </Field>
  );
}

function FontOption({ id }: { id: KeyOf<"font"> }) {
  const { look, label, onReset, openPage } = useOption(id);
  const { fontName } = useWords();
  return (
    <Opener
      label={label}
      opens={id}
      onReset={onReset}
      onClick={() => openPage(id)}
    >
      <span
        className="min-w-0 flex-1 truncate text-lg leading-tight"
        style={{ fontFamily: fontStack(look[id] || look.font) }}
      >
        {fontName(id, look[id])}
      </span>
    </Opener>
  );
}

function MediaOption({ id }: { id: KeyOf<"media"> }) {
  const { look, label, onReset, settings, surface, save } = useOption(id);
  return (
    <MediaField
      label={label}
      value={look[id]}
      images
      onReset={onReset}
      onPut={(file = "", media) =>
        save({
          ...change(settings, surface, one(id, file)),
          overlayMedia: media,
        })
      }
    />
  );
}
