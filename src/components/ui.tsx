import {
  isValidElement,
  type ButtonHTMLAttributes,
  type ReactNode,
  useState,
} from "react";
import * as Switch from "@radix-ui/react-switch";
import {
  Check,
  Copy,
  FlaskConical,
  Globe,
  Info,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";
import { cn, readableOn } from "../lib/utils";
import { useT } from "../lib/i18n";
import { PLATFORMS, presetOf } from "../lib/platforms";
import type { ChatPlatform, PlatformId } from "../lib/types";
import { chatProvider } from "../platforms";
import { Mascot } from "./decor";
import { Tooltip } from "./Tooltip";

// pop is a compatibility alias for tomato, distinct from the CSS shadow utility.
type Variant =
  "primary" | "tomato" | "pop" | "ghost" | "outline" | "danger" | "subtle";
type Size = "sm" | "md" | "lg";

// Use contrasting status ink; index.css overrides it for the light theme.
const TOMATO =
  "bg-tomato text-night hover:bg-tomato-strong pop active:translate-x-1 active:translate-y-1 active:shadow-none font-display font-bold";
const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brass text-brass-ink hover:bg-brass-strong pop-brass active:translate-x-1 active:translate-y-1 active:shadow-none font-display font-bold",
  tomato: TOMATO,
  pop: TOMATO,
  ghost: "text-ink-muted hover:text-ink hover:bg-surface-2",
  outline: "border-2 border-border text-ink hover:border-brass",
  danger:
    "bg-bad/15 text-bad hover:bg-bad/25 border-2 border-bad/40 font-display font-bold",
  subtle: "bg-surface-2 text-ink hover:bg-surface-3",
};
const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-sm gap-1.5 rounded-sm",
  md: "h-10 px-4 text-sm gap-2 rounded-md",
  lg: "h-14 px-7 text-lg gap-2.5 rounded-md",
};

export function Button({
  variant = "subtle",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  title,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}) {
  const button = (
    <button
      data-on-brass={variant === "primary" ? "" : undefined}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={isValidElement(children) ? title : undefined}
      // Keep pointer events enabled so the disabled reason remains available on hover.
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap transition-[color,background-color,border-color,transform,opacity] duration-75 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading && (
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
      )}
      {children}
    </button>
  );
  return title ? <Tooltip content={title}>{button}</Tooltip> : button;
}

/** A button that is only an icon; `label` names it for the tooltip and for screen readers. */
export function IconButton({
  label,
  on,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  /** Makes it a switch: pressed or not. */
  on?: boolean;
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={on}
        data-on-brass={on ? "" : undefined}
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40",
          on
            ? "bg-brass text-brass-ink"
            : "text-ink-muted hover:bg-surface-3 hover:text-ink",
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function Card({
  className,
  accent,
  pop,
  children,
  ...rest
}: {
  className?: string;
  accent?: boolean;
  pop?: boolean;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg bg-surface p-5",
        accent && "accent-l",
        pop && "pop",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

type BadgeTone = "ok" | "warn" | "bad" | "live" | "brass" | "neutral";
const BADGE_TONES: Record<BadgeTone, string> = {
  ok: "bg-ok text-night",
  warn: "bg-warn text-night",
  bad: "bg-bad text-night",
  live: "bg-live text-night",
  brass: "bg-brass text-brass-ink",
  neutral: "bg-surface-3 text-ink-muted",
};

export function Badge({
  children,
  className,
  color,
  tone,
}: {
  children: ReactNode;
  className?: string;
  color?: string;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
        tone && BADGE_TONES[tone],
        className,
      )}
      style={
        color ? { backgroundColor: color, color: readableOn(color) } : undefined
      }
    >
      {children}
    </span>
  );
}

// Use an interactive tooltip only outside another button to avoid nested buttons.
export function ExperimentalBadge({
  className,
  interactive = false,
  size = "sm",
}: {
  className?: string;
  interactive?: boolean;
  size?: "sm" | "icon";
}) {
  const t = useT();
  const label = t("components.ui.experimental.label");
  const title = t("components.ui.experimental.title");
  const iconOnly = size === "icon";
  const cls = cn(
    "inline-flex shrink-0 items-center bg-tomato text-night",
    iconOnly
      ? "size-4 justify-center rounded-xs"
      : "-rotate-2 gap-1 rounded-sm px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider pop-sm",
    className,
  );
  const inner = (
    <>
      <FlaskConical className="size-3" strokeWidth={2.6} aria-hidden />
      {iconOnly ? null : <> {label}</>}
    </>
  );
  const spoken = iconOnly ? `${label} — ${title}` : ` — ${title}`;
  if (interactive) {
    return (
      <Tooltip content={title}>
        <button
          type="button"
          aria-label={spoken}
          className={cn(cls, "cursor-help")}
        >
          {inner}
        </button>
      </Tooltip>
    );
  }
  return (
    <span title={iconOnly ? spoken : title} className={cls}>
      {inner}
      <span className="sr-only">{spoken}</span>
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-md px-1 transition-colors before:absolute before:inset-x-0 before:-inset-y-1",
        "bg-surface-3 data-[state=checked]:bg-brass",
        "disabled:pointer-events-none disabled:opacity-40",
      )}
    >
      <Switch.Thumb
        className={cn(
          "block size-4 rounded-[4px] bg-ink-faint transition-transform",
          "data-[state=checked]:translate-x-5 data-[state=checked]:bg-brass-ink",
        )}
      />
    </Switch.Root>
  );
}

export function PlatformGlyph({
  id,
  size = 44,
}: {
  id: PlatformId | ChatPlatform;
  size?: number;
}) {
  // Chat-only providers have no destination preset; old or edited configurations may hold unknown IDs.
  const color =
    PLATFORMS[id]?.color ?? chatProvider(id)?.color ?? presetOf(id).color;
  const fg = readableOn(color);
  const path = PLATFORMS[id]?.icon ?? chatProvider(id)?.icon;
  const glyph = size * 0.52;
  return (
    <div
      className="grid shrink-0 place-items-center rounded-md pop-sm"
      style={{ width: size, height: size, backgroundColor: color }}
    >
      {path ? (
        <svg
          viewBox="0 0 24 24"
          width={glyph}
          height={glyph}
          fill={fg}
          aria-hidden
        >
          <path d={path} />
        </svg>
      ) : (
        <Globe
          width={glyph}
          height={glyph}
          style={{ color: fg }}
          strokeWidth={2.4}
        />
      )}
    </div>
  );
}

export function SectionTitle({
  kicker,
  title,
  subtitle,
  right,
}: {
  kicker?: string;
  title: ReactNode;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {kicker && (
          <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-brass">
            {kicker}
          </div>
        )}
        <h2 className="text-3xl">{title}</h2>
        {subtitle && (
          <p className="mt-2 max-w-xl text-sm text-ink-muted">{subtitle}</p>
        )}
      </div>
      {right}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "ok" | "warn" | "bad";
}) {
  const toneColor =
    tone === "ok"
      ? "text-ok"
      : tone === "warn"
        ? "text-warn"
        : tone === "bad"
          ? "text-bad"
          : "text-ink";
  return (
    <div className="rounded-md border-t-2 border-brass/50 bg-surface-2 px-4 py-3">
      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 font-display text-2xl font-extrabold tabular-nums",
          toneColor,
        )}
      >
        {value}
      </div>
      {hint && <div className="text-xs text-ink-faint">{hint}</div>}
    </div>
  );
}

export function Hint({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <Tooltip content={text}>
      <button
        type="button"
        aria-label={text}
        className={cn(
          "relative inline-flex cursor-help align-middle text-ink-faint transition-colors before:absolute before:-inset-x-1.5 before:-inset-y-[9px] hover:text-ink",
          className,
        )}
      >
        <Info className="size-3.5" aria-hidden />
      </button>
    </Tooltip>
  );
}

export function Input({
  className,
  invalid,
  revealable = true,
  ...rest
}: React.ComponentProps<"input"> & {
  invalid?: boolean;
  revealable?: boolean;
}) {
  const t = useT();
  const [show, setShow] = useState(false);
  const password = revealable && rest.type === "password";
  const input = (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        "h-10 w-full rounded-md border-2 border-border bg-surface-2 px-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-brass disabled:cursor-not-allowed disabled:opacity-50",
        invalid && "border-bad focus:border-bad",
        password && "pr-10",
        className,
      )}
      {...rest}
      type={password && show ? "text" : rest.type}
    />
  );
  if (!password) return input;
  return (
    <span className="relative block w-full min-w-0 flex-1">
      {input}
      <button
        type="button"
        disabled={rest.disabled}
        aria-label={t(
          show ? "components.password.hide" : "components.password.show",
        )}
        aria-pressed={show}
        className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded text-ink-muted hover:bg-surface-3"
        onClick={() => setShow((value) => !value)}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </span>
  );
}

export function CopyField({
  label,
  value,
  mono,
  stacked,
  className,
}: {
  label?: string;
  value: string;
  mono?: boolean;
  /** Label above the value, for narrow panels where a side label would truncate it. */
  stacked?: boolean;
  className?: string;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* Clipboard access may be denied; leave the value available for manual copying. */
    }
  };
  return (
    <div
      className={cn(
        "flex items-center gap-2",
        stacked && "flex-wrap gap-y-1",
        className,
      )}
    >
      {label && (
        <div
          className={cn(
            "shrink-0 text-xs font-bold uppercase tracking-wide text-ink-faint",
            stacked ? "w-full" : "w-40",
          )}
        >
          {label}
        </div>
      )}
      <div
        data-selectable
        className={cn(
          "min-w-0 flex-1 truncate rounded-md bg-surface px-3 py-2 text-sm",
          mono && "font-mono",
        )}
      >
        {value}
      </div>
      <Button
        variant="subtle"
        size="sm"
        onClick={copy}
        // Translate complete accessible labels to preserve locale-specific word order.
        aria-label={
          label
            ? t("components.ui.copy.aria", { label })
            : t("components.ui.copy")
        }
      >
        {copied ? (
          <Check className="size-4 text-ok" />
        ) : (
          <Copy className="size-4" />
        )}
        {copied ? t("components.ui.copied") : t("components.ui.copy")}
      </Button>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-surface px-6 py-12 text-center pop",
        className,
      )}
    >
      <div className="mx-auto mb-4 grid size-16 -rotate-3 place-items-center rounded-lg bg-brass text-brass-ink pop-brass">
        <Mascot className="size-9 animate-shout" />
      </div>
      <h3 className="text-2xl">{title}</h3>
      {children && (
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
          {children}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
