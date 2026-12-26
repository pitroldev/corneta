/** The pieces every section of the style editor is made of. */
import { ChevronDown, RotateCcw } from "lucide-react";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Button, Toggle } from "../../../components/ui";
import { Tooltip } from "../../../components/Tooltip";
import { useT } from "../../../lib/i18n";
import { cn } from "../../../lib/utils";

/** Controls that belong together, with a line between them and the next ones. */
export function Group({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b-2 border-border-soft py-4 first:pt-0 last:border-0 last:pb-0">
      {children}
    </div>
  );
}

export function GroupTitle({ children }: { children: ReactNode }) {
  return <h4 className="font-display text-base font-extrabold">{children}</h4>;
}

/** Tells apart what the streamer already changed. */
export function ChangedMark({ label }: { label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="size-2 shrink-0 rounded-full bg-brass"
    />
  );
}

/** The title over a group: a control with the same name does not say it again. */
const Titled = createContext("");

/** A group of controls under its title, with what it is set to on the same line. */
export function Fold({
  title,
  value,
  changed,
  open,
  onToggle,
  children,
}: {
  title: string;
  value?: ReactNode;
  changed: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const header = useRef<HTMLButtonElement>(null);
  return (
    <section className="border-b-2 border-border-soft last:border-0">
      <h4>
        <button
          ref={header}
          type="button"
          aria-expanded={open}
          onClick={() => {
            onToggle();
            // The group that was open above this one takes its height away.
            requestAnimationFrame(() =>
              header.current?.scrollIntoView({ block: "nearest" }),
            );
          }}
          className="group flex min-h-11 w-full items-center gap-2 text-left"
        >
          <span className="shrink-0 font-display text-sm font-extrabold group-hover:text-brass-text">
            {title}
          </span>
          {changed && <ChangedMark label={t("look.alert.changed")} />}
          <span className="flex min-w-0 flex-1 justify-end text-xs font-bold text-ink-muted">
            {!open && value}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-ink-faint transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </h4>
      {open && (
        <Titled value={title}>
          <div className="flex flex-col gap-4 pb-5 pt-1">{children}</div>
        </Titled>
      )}
    </section>
  );
}

/** Long lists open with a few rows, and the chosen one is always there. */
export function useFirst<T>(
  items: readonly T[],
  first: number,
  isOn: (item: T) => boolean,
): [shown: readonly T[], more: ReactNode] {
  const t = useT();
  const [all, setAll] = useState(false);
  // One row more is no shorter than the button that would show it.
  if (all || items.length <= first + 3) return [items, null];
  const chosen = items.findIndex(isOn);
  return [
    chosen < first
      ? items.slice(0, first)
      : [...items.slice(0, first - 1), items[chosen]!],
    <Button
      key="more"
      size="sm"
      className="w-full text-xs font-bold"
      onClick={() => setAll(true)}
    >
      {t("look.all", { count: items.length })}
    </Button>,
  ];
}

/** What a control changes, its value and the way back, over the control itself. */
export function Field({
  label,
  value,
  onReset,
  children,
}: {
  label: string;
  value?: string;
  onReset?: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  const undo = t("look.reset", { name: label });
  const said = useContext(Titled) === label;
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <div
        className={cn(
          "flex min-h-6 items-center gap-1.5",
          said && !value && !onReset && "hidden",
        )}
      >
        <span className="min-w-0 flex-1 text-[13px] font-bold leading-snug first-letter:uppercase">
          {said ? value : label}
        </span>
        {onReset && (
          <Tooltip content={undo}>
            <button
              type="button"
              aria-label={undo}
              onClick={onReset}
              className="grid size-6 shrink-0 place-items-center rounded-sm text-ink-faint hover:bg-surface-2 hover:text-ink"
            >
              <RotateCcw className="size-3.5" aria-hidden />
            </button>
          </Tooltip>
        )}
        {value && !said && (
          <span className="inline-block shrink-0 text-xs font-bold tabular-nums text-ink-muted first-letter:uppercase">
            {value}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

/** A control small enough to sit beside its label. */
export function Line({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-8 items-center gap-3">
      <span className="min-w-0 flex-1 text-[13px] font-bold leading-snug">
        {label}
      </span>
      {children}
    </div>
  );
}

export function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Line label={label}>
      <Toggle checked={on} onChange={onChange} label={label} />
    </Line>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Shown instead of the label when it says the same in less space. */
  short?: string;
}

export function Chips<T extends string>({
  options,
  value,
  onPick,
}: {
  options: readonly Choice<T>[];
  value: T | undefined;
  onPick: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(({ value: option, label, short }) => (
        <Chip
          key={option}
          on={option === value}
          label={short && label}
          onClick={() => onPick(option)}
        >
          {short ?? label}
        </Chip>
      ))}
    </div>
  );
}

export function Chip({
  on,
  label,
  className,
  style,
  onClick,
  children,
}: {
  on: boolean;
  /** For a chip whose text does not say what it is. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      data-on-brass={on ? "" : undefined}
      onClick={onClick}
      style={style}
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-md border-2 px-2.5 text-[13px] font-bold transition-colors",
        on
          ? "border-brass bg-brass text-brass-ink"
          : "border-transparent bg-surface-2 text-ink-muted hover:border-brass/60 hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export interface Tile<T extends string> {
  value: T;
  label: string;
  art: ReactNode;
}

/** Choices that are easier to see than to read; the name shows up on the pointed one. */
export function Tiles<T extends string>({
  options,
  value,
  onPick,
}: {
  options: readonly Tile<T>[];
  value: T;
  onPick: (value: T) => void;
}) {
  const [shown, more] = useFirst(options, 20, (tile) => tile.value === value);
  return (
    <>
      <div className="grid grid-cols-5 gap-1.5">
        {shown.map(({ value: option, label, art }) => {
          const on = option === value;
          return (
            <Tooltip key={option} content={label}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={label}
                data-on-brass={on ? "" : undefined}
                onClick={() => onPick(option)}
                className={cn(
                  "grid h-11 place-items-center overflow-hidden rounded-md border-2 transition-colors",
                  on
                    ? "border-brass bg-brass text-brass-ink [--tile:var(--color-brass)]"
                    : "border-transparent bg-surface-2 text-ink-muted [--tile:var(--color-surface-2)] hover:border-brass/60 hover:text-ink",
                )}
              >
                {art}
              </button>
            </Tooltip>
          );
        })}
      </div>
      {more}
    </>
  );
}

export function Swatch({
  label,
  background,
  on,
  expanded,
  className = "size-8",
  onClick,
  children,
}: {
  label: string;
  /** Any CSS background: a colour or, for the ones that vary, several. */
  background: string;
  on: boolean;
  /** For the one that opens the colour picker. */
  expanded?: boolean;
  className?: string;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-pressed={on}
        aria-expanded={expanded}
        aria-label={label}
        onClick={onClick}
        style={{ background }}
        className={cn(
          "grid place-items-center rounded-md border-2 border-border transition-transform hover:scale-110",
          on && "outline-3 outline-offset-2 outline-ink",
          className,
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}
