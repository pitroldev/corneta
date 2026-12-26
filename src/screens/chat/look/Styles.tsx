import {
  BookmarkPlus,
  ChevronLeft,
  ClipboardCopy,
  ClipboardPaste,
  Pin,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Input } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import { defaultConfig } from "../../../lib/factory";
import { toast } from "../../../lib/toast";
import { useConfirm } from "../../../lib/useConfirm";
import { cn, uid } from "../../../lib/utils";
import {
  dressed,
  isPlain,
  isWearing,
  presetStyle,
  readStyleCode,
  sameLook,
  styleCode,
  styleOf,
  wear,
  type Colors,
} from "../../../overlay/edit";
import { isEmptyLook, type Surface } from "../../../overlay/look";
import type { Look } from "../../../overlay/options";
import { PRESETS, THEMES, type Theme } from "../../../overlay/presets";
import { withBig, withRule } from "../../../overlay/rules";
import type { OtherSurface, OverlayStyle } from "../../../overlay/saved";
import { lookOf } from "../../../overlay/settings";
import { Chip, GroupTitle, Switch } from "./controls";
import OverlayPreview from "./OverlayPreview";
import { regionOf, SCENES } from "./scenes";
import { useStudio } from "./studio";

/** Matches the native limits. */
const MAX_SAVED = 30;
const MAX_NAME = 40;

/** Every style is shown on the same settings, so the only difference between two cards is the style. */
const PLAIN = defaultConfig().settings;
/** A calm piece of sky. */
const BEHIND = regionOf(PLAIN, "alerts", { width: 640, height: 360 });

export function StyleCard({
  style,
  name,
  surface,
  on,
  onPick,
  onRemove,
}: {
  style: OverlayStyle;
  name: string;
  surface: Surface;
  on: boolean;
  onPick: () => void;
  onRemove?: () => void;
}) {
  const t = useT();
  const frame = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const removal = useConfirm();
  // Dozens of overlays drawn at once would hold the panel back.
  useEffect(() => {
    const watcher = new IntersectionObserver(
      ([entry]) => setSeen(!!entry?.isIntersecting),
      { rootMargin: "160px" },
    );
    watcher.observe(frame.current!);
    return () => watcher.disconnect();
  }, []);
  const worn = useMemo(
    () => ({ ...PLAIN, ...wear(PLAIN, surface, style) }),
    [surface, style],
  );
  return (
    <div className="relative">
      <button
        type="button"
        aria-pressed={on}
        onClick={onPick}
        className={cn(
          "block w-full overflow-hidden rounded-md border-2 text-left transition-colors",
          on ? "border-brass" : "border-border-soft hover:border-brass/60",
        )}
      >
        <div ref={frame} className="aspect-video bg-night">
          {seen && (
            <OverlayPreview
              surface={surface}
              settings={worn}
              region={BEHIND}
              picture={SCENES.night}
              card
            />
          )}
        </div>
        <span
          data-on-brass={on ? "" : undefined}
          className={cn(
            "block truncate px-2 py-1 text-xs font-bold",
            on ? "bg-brass text-brass-ink" : "bg-surface-2 text-ink-muted",
            onRemove && "pr-9",
          )}
        >
          {name}
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={
            removal.armed
              ? t("look.styles.remove.sure")
              : t("look.styles.remove", { name })
          }
          onClick={() => {
            if (removal.confirm()) onRemove();
          }}
          className={cn(
            "absolute bottom-0.5 right-0.5 flex h-6 items-center gap-1 rounded-sm px-1.5 text-xs font-bold",
            removal.armed
              ? "bg-bad text-night"
              : on
                ? "text-brass-ink"
                : "text-ink-faint hover:text-bad",
          )}
        >
          <Trash2 className="size-3.5" aria-hidden />
          {removal.armed && t("look.styles.remove.sure")}
        </button>
      )}
    </div>
  );
}

const CARDS = "grid grid-cols-2 gap-2";

const inStyle = (colors?: Colors) =>
  PRESETS.map((preset) => ({
    id: preset.id,
    theme: preset.theme,
    style: presetStyle(preset, colors),
  }));
export const READY = inStyle();

/** What a look is called, when it is one of the styles the streamer can choose. */
export function useStyleName(
  surface: OtherSurface,
): (look: Look) => string | undefined {
  const t = useT();
  const { settings } = useStudio();
  return (look) => {
    const wears = ({ style }: { style: OverlayStyle }) =>
      sameLook(look, dressed(style, surface));
    const mine = settings.overlaySavedLooks.find((style) => wears({ style }));
    const ready = READY.find(wears);
    return mine?.name ?? (ready && t(`look.preset.${ready.id}`));
  };
}

/** The styles of one theme, or all of them. */
export function ThemePicker({
  theme,
  onPick,
}: {
  theme: Theme | null;
  onPick: (theme: Theme | null) => void;
}) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t("look.theme")}
      className="flex flex-wrap gap-1"
    >
      {[null, ...THEMES].map((id) => (
        <Chip
          key={id}
          on={id === theme}
          className="px-2"
          onClick={() => onPick(id)}
        >
          {t(`look.theme.${id ?? "all"}`)}
        </Chip>
      ))}
    </div>
  );
}

export function StylesSection({
  keep,
  onKeep,
  theme,
  onTheme,
}: {
  /** Whether the styles come in the channel's colours instead of their own. */
  keep: boolean;
  onKeep: (keep: boolean) => void;
  theme: Theme | null;
  onTheme: (theme: Theme | null) => void;
}) {
  const t = useT();
  const { look, settings, surface, save, play } = useStudio();
  const { accent, accent2 } = look;
  const saved = settings.overlaySavedLooks;
  const ready = useMemo(
    () => (keep ? inStyle([accent, accent2]) : READY),
    [keep, accent, accent2],
  );
  const card = (style: OverlayStyle) => ({
    style,
    surface,
    on: isWearing(settings, surface, style),
    onPick() {
      save(wear(settings, surface, style, { keepApart: true }));
      play({ quiet: true });
    },
  });
  return (
    <div className="flex flex-col gap-3">
      {saved.length > 0 && (
        <>
          <GroupTitle>{t("look.styles.mine")}</GroupTitle>
          <div className={CARDS}>
            {saved.map((style) => (
              <StyleCard
                key={style.id}
                {...card(style)}
                name={style.name}
                onRemove={() =>
                  save({
                    overlaySavedLooks: saved.filter(
                      ({ id }) => id !== style.id,
                    ),
                  })
                }
              />
            ))}
          </div>
          <GroupTitle>{t("look.styles.ready")}</GroupTitle>
        </>
      )}
      <ThemePicker theme={theme} onPick={onTheme} />
      <Switch label={t("look.styles.keep")} on={keep} onChange={onKeep} />
      <div className={CARDS}>
        {ready
          .filter((one) => !theme || one.theme === theme)
          .map(({ id, style }) => (
            <StyleCard
              key={id}
              {...card(style)}
              name={t(`look.preset.${id}`)}
            />
          ))}
      </div>
    </div>
  );
}

/** The top of a list that takes the whole panel. */
export function PageHeader({
  onBack,
  children,
}: {
  onBack: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="sticky -top-4 z-10 -mx-4 -mt-4 flex items-center gap-2 border-b-2 border-border-soft bg-surface px-4 py-3">
      <Button
        variant="ghost"
        size="sm"
        className="px-2"
        title={t("look.back")}
        onClick={onBack}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </Button>
      {children}
    </div>
  );
}

/** A style for one kind of alert, or for its large amounts. */
export function KindStyles({ onBack }: { onBack: () => void }) {
  const t = useT();
  const { settings, kind, big, save, play } = useStudio();
  const [theme, setTheme] = useState<Theme | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  if (!kind) return null;
  const rules = settings.overlayAlertRules;
  const rule = rules[kind];
  const now = big ? rule?.big?.look : rule?.look;
  const put = (look: Look | undefined) => {
    save({
      overlayAlertRules: big
        ? withBig(rules, kind, { look })
        : withRule(rules, kind, { look }),
    });
    play({ quiet: true });
  };
  const card = (style: OverlayStyle) => {
    const look = dressed(style, "alerts");
    return {
      style,
      surface: "alerts" as const,
      on: !!now && sameLook(now, look),
      onPick: () => put(look),
    };
  };
  const shared = lookOf(settings, "alerts");
  return (
    <div className="flex flex-col gap-3">
      <PageHeader onBack={onBack}>
        <h4
          ref={heading}
          tabIndex={-1}
          className="min-w-0 flex-1 font-display text-base font-extrabold leading-tight"
        >
          {t("look.alert.style.of", { kind: t(`look.kind.${kind}`) })}
        </h4>
      </PageHeader>
      <Button size="sm" disabled={!now} onClick={() => put(undefined)}>
        {t("look.alert.style.like")}
      </Button>
      <Button
        size="sm"
        disabled={isEmptyLook(shared) || (!!now && sameLook(now, shared))}
        onClick={() => put(shared)}
      >
        <Pin className="size-4" aria-hidden />
        {t("look.alert.style.keep")}
      </Button>
      <ThemePicker theme={theme} onPick={setTheme} />
      <div className={CARDS}>
        {!theme &&
          settings.overlaySavedLooks.map((style) => (
            <StyleCard key={style.id} {...card(style)} name={style.name} />
          ))}
        {READY.filter((one) => !theme || one.theme === theme)
          // The one without a look would be the same as having none.
          .filter(({ style }) => !isEmptyLook(dressed(style, "alerts")))
          .map(({ id, style }) => (
            <StyleCard
              key={id}
              {...card(style)}
              name={t(`look.preset.${id}`)}
            />
          ))}
      </div>
    </div>
  );
}

/** Stays under the list of styles: keeping the one on screen and trading it with somebody. */
export function StyleActions() {
  const t = useT();
  const { settings, surface, save, play } = useStudio();
  const [asking, setAsking] = useState<"name" | "code" | null>(null);
  const home = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  const saved = settings.overlaySavedLooks;
  const now = styleOf(settings, surface);
  const nothing = isPlain(now);
  const base = t("look.styles.save.base", { n: saved.length + 1 });
  const ask = (what: "name" | "code") => {
    setAsking(asking === what ? null : what);
    setTyped("");
    setWrong(false);
  };

  const share = () =>
    navigator.clipboard.writeText(styleCode(now)).then(
      () => toast.success(t("look.styles.share.done")),
      () => toast.error(t("look.styles.share.failed")),
    );
  const submit = () => {
    if (asking === "name") {
      const name = typed.trim() || base;
      save({
        overlaySavedLooks: [...saved, { id: uid("look"), name, ...now }],
      });
    } else {
      const style = readStyleCode(typed);
      if (!style) return setWrong(true);
      save(wear(settings, surface, style, { keepApart: true }));
      play({ quiet: true });
    }
    // The field is about to go, and the keyboard would start over with it.
    home.current
      ?.querySelector<HTMLElement>(`[data-asks="${asking}"]`)
      ?.focus();
    setAsking(null);
  };

  return (
    <div
      ref={home}
      className="flex flex-col gap-2 border-t-2 border-border-soft bg-surface p-4 pt-3"
    >
      {asking && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input
            // The field only exists because of the button that was just pressed.
            ref={(field) => field?.focus()}
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setWrong(false);
            }}
            invalid={wrong}
            maxLength={asking === "name" ? MAX_NAME : undefined}
            placeholder={asking === "name" ? base : "CORNETA-…"}
            aria-label={t(
              asking === "name" ? "look.styles.save.name" : "look.styles.paste",
            )}
            className="h-9 min-w-0 flex-1"
          />
          <Button type="submit" variant="primary" className="h-9">
            {t(
              asking === "name"
                ? "look.styles.save.do"
                : "look.styles.paste.do",
            )}
          </Button>
        </form>
      )}
      {wrong && (
        <p role="alert" className="text-xs font-semibold text-bad">
          {t("look.styles.paste.bad")}
        </p>
      )}
      <Button
        size="sm"
        variant="outline"
        data-asks="name"
        aria-expanded={asking === "name"}
        disabled={nothing || saved.length >= MAX_SAVED}
        title={
          saved.length >= MAX_SAVED
            ? t("look.styles.save.full", { max: MAX_SAVED })
            : undefined
        }
        onClick={() => ask("name")}
      >
        <BookmarkPlus className="size-4" aria-hidden />
        {t("look.styles.save")}
      </Button>
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 px-2 text-xs font-bold"
          disabled={nothing}
          onClick={() => void share()}
        >
          <ClipboardCopy className="size-4" aria-hidden />
          {t("look.styles.share")}
        </Button>
        <Button
          size="sm"
          className="flex-1 px-2 text-xs font-bold"
          data-asks="code"
          aria-expanded={asking === "code"}
          onClick={() => ask("code")}
        >
          <ClipboardPaste className="size-4" aria-hidden />
          {t("look.styles.paste")}
        </Button>
      </div>
    </div>
  );
}
