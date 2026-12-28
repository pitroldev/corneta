import { useEffect, useId, useRef, type PointerEvent } from "react";
import { ChevronDown, GripVertical } from "lucide-react";
import { useConnectLine } from "../../components/platforms/useConnectLine";
import { IconButton, PlatformGlyph, Toggle } from "../../components/ui";
import { platformFacts, type PlatformFact } from "../../lib/destinationLine";
import { useT, type MessageKey } from "../../lib/i18n";
import { platformName, presetOf } from "../../lib/platforms";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";
import { useReadinessContext } from "../../lib/useReadiness";
import { cn, scrollIntoViewRespectingMotion } from "../../lib/utils";
import { sanitizeHost, type TargetIssue } from "../../lib/validation";
import { PlatformDetails } from "./PlatformDetails";

const FACT: Record<PlatformFact, MessageKey> = {
  off: "platforms.line.off",
  account: "platforms.line.account",
  key: "platforms.line.key",
  portrait: "golive.line.portrait",
  split: "golive.line.split",
};

export function PlatformRow({
  target,
  issues,
  open,
  focused,
  arrived,
  onOpen,
  onFix,
  onGrab,
  onRemove,
}: {
  target: Target;
  issues: readonly TargetIssue[];
  open: boolean;
  /** Opened to fill in what is missing, which takes the keyboard. */
  focused: boolean;
  /** Just added, or the one another screen sent the streamer to. */
  arrived: boolean;
  onOpen: (open: boolean) => void;
  onFix: () => void;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const targets = useStore((s) => s.config!.targets);
  const toggleTarget = useStore((s) => s.toggleTarget);
  const moveTarget = useStore((s) => s.moveTarget);
  const context = useReadinessContext();
  const { lacks, action, panel } = useConnectLine(target, issues, { onFix });
  const row = useRef<HTMLLIElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const details = useId();

  useEffect(() => {
    if (open || arrived) scrollIntoViewRespectingMotion(row.current, "nearest");
  }, [open, arrived]);
  useEffect(() => {
    if (!arrived) return;
    // The picker gives the focus back to its button in a task of its own, before this one.
    const id = setTimeout(() => {
      if (row.current?.contains(document.activeElement)) return;
      const missing = row.current?.querySelector<HTMLElement>(
        "input, [data-on-brass]",
      );
      (missing ?? main.current)?.focus({ preventScroll: true });
    });
    return () => clearTimeout(id);
  }, [arrived]);

  const on = target.enabled;
  const name = target.name.trim() || platformName(target.platformId, t);
  const facts = platformFacts(target, targets, context).map((fact) =>
    t(FACT[fact]),
  );
  // With a server of the streamer's own, the address is what tells one row from another.
  const host =
    on && presetOf(target.platformId).userServer
      ? sanitizeHost(target.ingestUrl)
      : "";
  const line = lacks ?? [host, ...facts].filter(Boolean).join(" · ");
  const toggleOpen = () => onOpen(!open);
  return (
    <li ref={row} data-row className="scroll-my-6 rounded-lg bg-surface">
      <div className="group/row flex min-h-[76px] items-center gap-3 pl-2 pr-4">
        <IconButton
          label={t("platforms.move", { name })}
          // WebKit on macOS focuses a clicked button only when its tabIndex is explicit.
          tabIndex={0}
          onPointerDown={onGrab}
          onKeyDown={(event) => {
            const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
            if (!step) return;
            event.preventDefault();
            moveTarget(target.id, step as -1 | 1);
          }}
          className="w-6 cursor-grab touch-none text-ink-faint active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </IconButton>
        <button
          ref={main}
          type="button"
          aria-expanded={open}
          aria-controls={open ? details : undefined}
          onClick={toggleOpen}
          className="flex min-w-0 flex-1 items-center gap-3.5 self-stretch rounded-md text-left"
        >
          <span className={cn("transition-opacity", !on && "opacity-35")}>
            <PlatformGlyph id={target.platformId} size={42} />
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block truncate font-display text-lg font-bold leading-tight",
                !on && "text-ink-faint",
              )}
            >
              {name}
            </span>
            <span
              className={cn(
                "block truncate text-[13px]",
                lacks ? "font-semibold text-warn" : "text-ink-muted",
              )}
            >
              {line}
            </span>
          </span>
        </button>
        {!open && action}
        <Toggle
          checked={on}
          onChange={() => toggleTarget(target.id)}
          label={t("platforms.use", { name })}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={toggleOpen}
          className="-mr-1 grid size-8 shrink-0 place-items-center rounded-md text-ink-faint transition-colors hover:bg-surface-2 group-hover/row:text-ink"
        >
          <ChevronDown
            className={cn("size-5 transition-transform", open && "rotate-180")}
          />
        </button>
      </div>
      {!open && panel && <div className="pb-4 pl-[100px] pr-4">{panel}</div>}
      {open && (
        <div
          id={details}
          className="mx-4 border-t border-border-soft pb-4 pt-4"
        >
          <PlatformDetails
            target={target}
            name={name}
            focused={focused}
            onRemove={onRemove}
          />
        </div>
      )}
    </li>
  );
}
