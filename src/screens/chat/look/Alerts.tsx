import { ChevronRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Select } from "../../../components/Select";
import { Button, Input, Toggle } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useI18n, useT } from "../../../lib/i18n";
import type { AlertKind, AppSettings } from "../../../lib/types";
import { draftInputProps, useDraft } from "../../../lib/useDraft";
import { cn } from "../../../lib/utils";
import { colorName } from "../../../overlay/surprise";
import { ALERT_KINDS, alertPhrase, KINDS } from "../../../overlay/alerts";
import { codeFor, pageOf } from "../../../overlay/code/options";
import { mediaKind } from "../../../overlay/media";
import {
  isShown,
  keepFile,
  show,
  withBig,
  withRule,
} from "../../../overlay/rules";
import { sampleAlert } from "../../../overlay/samples";
import type { AlertChange } from "../../../overlay/saved";
import { isSound, SOUND_IDS } from "../../../overlay/sounds";
import { wordsIn } from "../../../overlay/words";
import { ChangedMark, Field, Fold, Line } from "./controls";
import { MediaField } from "./Media";
import {
  Opener,
  Paint,
  SettingAmount,
  sketchProps,
  useWords,
  valuesOf,
} from "./Options";
import { Shows } from "./Shows";
import { hear, ownSounds, useOwnSound } from "./Sounds";
import { PageHeader, useStyleName } from "./Styles";
import { useStudio, type KindPart } from "./studio";

const EMOJI = [
  "🎉",
  "⭐",
  "💜",
  "🔥",
  "🚀",
  "👑",
  "💰",
  "💎",
  "🎁",
  "🥳",
  "🏆",
  "⚡",
  "👀",
  "🍕",
  "🦄",
  "🐸",
];
/** Matches the native limits. */
const MAX_PHRASE = 200;
const MAX_MB = 12;
/** Shorter than any alert may last, so it stands for the time every alert has. */
const USUAL = 1;

export function AlertsSection() {
  const { kind } = useStudio();
  return kind ? <KindEditor key={kind} kind={kind} /> : <KindList />;
}

function KindList() {
  const t = useT();
  const { settings, save, editKind } = useStudio();
  return (
    <ul className="flex flex-col gap-1.5">
      {KINDS.map((kind) => {
        const name = t(`look.kind.${kind}`);
        const on = isShown(settings, kind);
        const { off: _, ...changes } = settings.overlayAlertRules[kind] ?? {};
        return (
          <li key={kind} className="flex items-center gap-2">
            <button
              type="button"
              data-opens={kind}
              aria-label={t("look.alert.edit", { kind: name })}
              onClick={() => editKind(kind)}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-md bg-surface-2 px-2.5 text-left hover:bg-surface-3"
            >
              <span className={cn("text-xl", !on && "opacity-40")} aria-hidden>
                {changes.emoji ?? ALERT_KINDS[kind].emoji}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 text-[13px] font-bold leading-tight",
                  !on && "text-ink-faint",
                )}
              >
                {name}
              </span>
              {Object.keys(changes).length > 0 && (
                <ChangedMark label={t("look.alert.changed")} />
              )}
              <ChevronRight
                className="size-4 shrink-0 text-ink-faint"
                aria-hidden
              />
            </button>
            <Toggle
              checked={on}
              onChange={(next) => save(show(settings, kind, next))}
              label={t("look.alert.show", { kind: name })}
            />
          </li>
        );
      })}
    </ul>
  );
}

type Change = AlertChange;
/** What each group of the editor changes. */
const FOLDS: Record<KindPart, readonly (keyof Change)[]> = {
  words: ["text", "emoji"],
  look: ["look", "color", "size"],
  image: ["image"],
  arrival: ["enter", "party"],
  sound: ["sound", "volume"],
  time: ["secs"],
};
const FOLD_IDS = Object.keys(FOLDS) as KindPart[];

/** Code of the streamer draws this kind, in clothes and with a way in of its own. */
const isCoded = ({ overlayCode }: AppSettings, kind: AlertKind): boolean =>
  !!pageOf(codeFor(overlayCode, "alerts", kind));

/** The rule being edited: the usual one, or what changes on top of it for a large amount. */
function useRule(kind: AlertKind) {
  const { settings, big, save, sketch } = useStudio();
  const rules = settings.overlayAlertRules;
  const rule = rules[kind] ?? {};
  const now: Change = big ? (rule.big ?? {}) : rule;
  const patch = (next: Change) => ({
    overlayAlertRules: big
      ? withBig(rules, kind, next)
      : withRule(rules, kind, next),
  });
  return {
    rule,
    now,
    /** What shows when this one says nothing. */
    under: (big ? rule : {}) as Change,
    patch,
    put: (next: Change, group?: string) => save(patch(next), group),
    draft: (next: Change | null) => sketch(next && patch(next)),
  };
}

function KindEditor({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { settings, save, editKind, big, editBig, kindPart, openKindPart } =
    useStudio();
  const { rule, now } = useRule(kind);
  const rules = settings.overlayAlertRules;
  const preset = ALERT_KINDS[kind];
  const name = t(`look.kind.${kind}`);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const counted = preset.money || preset.counts;
  const waiting = big && !rule.big;
  const coded = isCoded(settings, kind);
  const changed = FOLD_IDS.some((id) => FOLDS[id].some((key) => key in now));
  const bodies: Record<KindPart, ReactNode> = {
    words: (
      <>
        <Phrase kind={kind} />
        <Emoji kind={kind} />
      </>
    ),
    look: <Clothes kind={kind} />,
    image: <Picture kind={kind} />,
    arrival: <Arrival kind={kind} />,
    sound: <KindSound kind={kind} />,
    time: <Stay kind={kind} />,
  };
  return (
    <>
      <PageHeader onBack={() => editKind(null)}>
        <h4
          ref={heading}
          tabIndex={-1}
          className="min-w-0 flex-1 font-display text-base font-extrabold leading-tight"
        >
          {name}
        </h4>
        <Toggle
          checked={isShown(settings, kind)}
          onChange={(next) => save(show(settings, kind, next))}
          label={t("look.alert.show", { kind: name })}
        />
      </PageHeader>
      {counted && (
        <div
          role="group"
          aria-label={t("look.alert.when")}
          className="mb-1 mt-3 grid grid-cols-2 gap-1 rounded-md bg-surface-2 p-1"
        >
          {([false, true] as const).map((large) => (
            <button
              key={String(large)}
              type="button"
              aria-pressed={big === large}
              onClick={() => editBig(large)}
              className={cn(
                "flex h-8 items-center justify-center gap-1.5 rounded-sm text-[13px] font-bold",
                big === large
                  ? "bg-surface-3 text-ink"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              {t(large ? "look.alert.when.big" : "look.alert.when.usual")}
              {large && rule.big && (
                <ChangedMark label={t("look.alert.changed")} />
              )}
            </button>
          ))}
        </div>
      )}
      {counted && (
        <div className="flex flex-col gap-1.5 border-b-2 border-border-soft py-3">
          {big ? (
            <Least
              key="from"
              label={t("look.alert.big.from")}
              empty={t("look.alert.big.never")}
              value={rule.big?.from}
              onChange={(from) =>
                save({ overlayAlertRules: withBig(rules, kind, { from }) })
              }
            />
          ) : (
            <Least
              key="min"
              label={t("look.alert.min")}
              empty={t("look.alert.min.none")}
              value={rule.min}
              onChange={(min) =>
                save({ overlayAlertRules: withRule(rules, kind, { min }) })
              }
            />
          )}
          {/* Taking it out while the keyboard leaves the field would steal the focus. */}
          <p className="text-xs text-ink-muted" hidden={!waiting}>
            {t("look.alert.big.note")}
          </p>
        </div>
      )}
      {!waiting &&
        FOLD_IDS.filter((id) => !coded || id !== "arrival").map((id) => (
          <Fold
            // What is being typed for one amount must not land on the other.
            key={`${id}-${big}`}
            title={t(
              coded && id === "look"
                ? "look.alert.color"
                : `look.alert.part.${id}`,
            )}
            changed={FOLDS[id].some((key) => key in now)}
            open={kindPart === id}
            onToggle={() => openKindPart(kindPart === id ? null : id)}
          >
            {bodies[id]}
          </Fold>
        ))}
      {changed && (
        <Button
          size="sm"
          className="mt-4 w-full"
          onClick={() =>
            save({
              overlayAlertRules: big
                ? withRule(rules, kind, { big: { from: rule.big!.from } })
                : withRule({ ...rules, [kind]: {} }, kind, {
                    off: rule.off,
                    min: rule.min,
                    big: rule.big,
                  }),
            })
          }
        >
          {t("look.alert.reset")}
        </Button>
      )}
    </>
  );
}

function Clothes({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { look, settings, openPage } = useStudio();
  const { now, under, put, draft, patch } = useRule(kind);
  const styleName = useStyleName("alerts");
  const worn = now.look ?? under.look;
  const base = ALERT_KINDS[kind].color;
  const color = (
    <Paint
      label={t("look.alert.color")}
      value={now.color ?? ""}
      tokens={[...new Set(["", base, look.accent, look.accent2])]}
      named={(token) =>
        token
          ? t(`chat.color.${colorName(token)}`)
          : t(under.color ? "look.alert.usual" : "look.alert.color.base")
      }
      onPreview={(hex) => draft(hex ? { color: hex } : null)}
      onChange={(color) => put({ color }, `color-${kind}`)}
    />
  );
  if (isCoded(settings, kind)) return color;
  return (
    <>
      <Opener
        label={t("look.alert.style")}
        opens="styles"
        onReset={now.look && (() => put({ look: undefined }))}
        onClick={() => openPage("styles")}
      >
        <span className="min-w-0 flex-1 truncate text-sm font-bold">
          {worn
            ? (styleName(worn) ?? t("look.alert.style.own"))
            : t("look.alert.style.base")}
        </span>
      </Opener>
      {color}
      <SettingAmount
        label={t("look.opt.size")}
        value={now.size ?? under.size ?? 100}
        min={50}
        max={250}
        step={10}
        text={(n) => `${n}%`}
        patch={(n) =>
          patch({ size: n === (under.size ?? 100) ? undefined : n })
        }
      />
    </>
  );
}

/** How this kind comes in and what it throws, when it is not like the others. */
function Arrival({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { play } = useStudio();
  const { now, put } = useRule(kind);
  const { nameOf } = useWords();
  const pick = (id: "enter" | "party") => {
    const options = [
      { value: "", label: t("look.alert.usual") },
      ...valuesOf(id).map((value) => ({ value, label: nameOf(id, value) })),
    ];
    const value = now[id] ?? "";
    return (
      <Field
        label={t(`look.opt.${id}`)}
        value={options.find((one) => one.value === value)?.label}
      >
        <Shows
          id={id}
          options={options}
          value={value}
          onPick={(next) => {
            put({ [id]: next || undefined } as Change);
            play({ quiet: true });
          }}
        />
      </Field>
    );
  };
  return (
    <>
      {pick("enter")}
      {pick("party")}
    </>
  );
}

function Stay({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { now, under, patch } = useRule(kind);
  const usual = under.secs ?? USUAL;
  return (
    <SettingAmount
      label={t("look.alert.secs")}
      value={now.secs ?? usual}
      min={USUAL}
      max={30}
      text={(n) => (n > USUAL ? `${n} s` : t("look.alert.secs.base"))}
      patch={(n) => patch({ secs: n > USUAL && n !== usual ? n : undefined })}
    />
  );
}

const SLOTS = ["name", "amount", "item"] as const;

function Phrase({ kind }: { kind: AlertKind }) {
  const { t, locale } = useI18n();
  const field = useRef<HTMLInputElement>(null);
  const { now, under, put, draft: sketch } = useRule(kind);
  const onPreview = (text: string | null) =>
    sketch(text === null ? null : { text });
  const draft = useDraft(
    now.text ?? "",
    (text) => put({ text }),
    (text) => text.trim(),
  );
  const say = wordsIn(locale);
  const { template, vars } = alertPhrase(sampleAlert(kind, say), locale, say);
  const slot = (id: (typeof SLOTS)[number]) =>
    `{${t(`look.alert.word.${id}`)}}`;
  /** Corneta's own phrase, with the names this language gives to the blanks. */
  const usual =
    under.text ??
    template.replace(/\{(\w+)\}/g, (_, id) =>
      slot(id as (typeof SLOTS)[number]),
    );
  const insert = (word: string) => {
    const input = field.current!;
    const { selectionStart: from, selectionEnd: to, value: text } = input;
    const next = (text.slice(0, from!) + word + text.slice(to!)).slice(
      0,
      MAX_PHRASE,
    );
    draft.change(next);
    onPreview(next);
    input.focus();
  };
  return (
    <Field label={t("look.alert.text")}>
      <Input
        {...sketchProps(draft, onPreview)}
        ref={field}
        maxLength={MAX_PHRASE}
        placeholder={usual}
        aria-label={t("look.alert.text")}
        className="h-9"
      />
      <div className="flex flex-wrap items-center gap-1.5">
        {SLOTS.filter((id) => vars[id]).map((id) => (
          <button
            key={id}
            type="button"
            aria-label={t("look.alert.text.insert", {
              word: t(`look.alert.word.${id}`),
            })}
            // Keeps the text field focused, so its draft is not saved half way.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insert(slot(id))}
            className="h-7 rounded-md bg-surface-2 px-2 font-mono text-xs font-bold text-ink-muted hover:bg-surface-3 hover:text-ink"
          >
            {slot(id)}
          </button>
        ))}
      </div>
    </Field>
  );
}

function Emoji({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { now: rule, under, put } = useRule(kind);
  const base = under.emoji ?? ALERT_KINDS[kind].emoji;
  const now = rule.emoji ?? base;
  const listed = [...new Set([base, ...EMOJI])].slice(0, EMOJI.length);
  const draft = useDraft(listed.includes(now) ? "" : now, (next) => {
    if (next.trim()) put({ emoji: next.trim() });
  });
  return (
    <Field label={t("look.alert.emoji")}>
      <div className="grid grid-cols-8 gap-1">
        {listed.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-pressed={emoji === now}
            onClick={() => put({ emoji: emoji === base ? undefined : emoji })}
            className={cn(
              "grid aspect-square place-items-center rounded-md text-lg",
              emoji === now ? "bg-brass" : "bg-surface-2 hover:bg-surface-3",
            )}
          >
            {emoji}
          </button>
        ))}
      </div>
      <Line label={t("look.alert.emoji.other")}>
        <Input
          {...draftInputProps(draft)}
          maxLength={16}
          aria-label={t("look.alert.emoji.other")}
          className="h-9 w-20 text-center text-lg"
        />
      </Line>
    </Field>
  );
}

/** Whether a video brings its own sound; one that does would be odd with another over it. */
async function talks(file: string): Promise<boolean> {
  try {
    const video = await (await api.overlayMedia(file))!.arrayBuffer();
    const sound = new OfflineAudioContext(1, 1, 44100).decodeAudioData(video);
    return (await sound).duration > 0;
  } catch {
    return false;
  }
}

function Picture({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { save, play } = useStudio();
  const { now, patch } = useRule(kind);
  return (
    <MediaField
      label={t("look.alert.picture")}
      note={t("look.alert.picture.note", { max: MAX_MB })}
      value={now.image}
      onPut={async (file, media) => {
        const video = mediaKind(file) === "video";
        const own = video && (await talks(file!)) ? "video" : undefined;
        save({
          overlayMedia: media,
          ...patch({
            image: file,
            sound: own ?? (now.sound === "video" ? undefined : now.sound),
          }),
        });
        play({ quiet: true });
      }}
    />
  );
}

function KindSound({ kind }: { kind: AlertKind }) {
  const t = useT();
  const { settings, save } = useStudio();
  const { now, under, patch, put } = useRule(kind);
  const { sound = "" } = now;
  const own = now.volume ?? under.volume ?? 100;
  const loud = (percent: number) =>
    Math.min(100, (settings.overlayAlertVolume * percent) / 100);
  const { asking, pick } = useOwnSound((chosen, file) => {
    save({
      overlayMedia: keepFile(settings, file),
      ...patch({ sound: chosen }),
    });
    void hear(chosen, loud(own));
  });
  const options = [
    {
      value: "base",
      label: t(under.sound ? "look.alert.usual" : "look.sound.base"),
    },
    { value: "none", label: t("look.sound.none") },
    ...(mediaKind(now.image ?? under.image) === "video"
      ? [{ value: "video", label: t("look.sound.video") }]
      : []),
    ...SOUND_IDS.map((id) => ({ value: id, label: t(`look.sound.id.${id}`) })),
    ...ownSounds(settings.overlayMedia).map(({ file, name }) => ({
      value: `file:${file}`,
      label: name,
    })),
    { value: "own", label: t("look.sound.own") },
  ];
  return (
    <>
      <Field label={t("look.alert.sound")}>
        <Select
          size="sm"
          value={sound || "base"}
          options={options}
          disabled={asking}
          onChange={(value) => {
            if (value === "own") return void pick();
            put({
              sound: value === "base" ? undefined : (value as Change["sound"]),
            });
            if (isSound(value)) void hear(value, loud(own));
          }}
          aria-label={t("look.alert.sound")}
        />
      </Field>
      <SettingAmount
        label={t("look.sound.volume")}
        value={own}
        min={10}
        max={200}
        step={10}
        text={(n) => `${n}%`}
        patch={(n) =>
          patch({ volume: n === (under.volume ?? 100) ? undefined : n })
        }
      />
    </>
  );
}

function Least({
  label,
  empty,
  value,
  onChange,
}: {
  label: string;
  empty: string;
  value: number | undefined;
  onChange: (amount: number | undefined) => void;
}) {
  const draft = useDraft(value ? String(value) : "", (typed) => {
    const amount = Number(typed.replace(",", "."));
    onChange(amount > 0 ? Math.min(amount, 1_000_000) : undefined);
  });
  return (
    <Line label={label}>
      <Input
        {...draftInputProps(draft)}
        inputMode="decimal"
        maxLength={9}
        placeholder={empty}
        aria-label={label}
        className="h-9 w-32 text-center font-bold"
      />
    </Line>
  );
}
