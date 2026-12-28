import type { RefAttributes } from "react";
import { Loader2, Play } from "lucide-react";
import { useT } from "../lib/i18n";
import { cn } from "../lib/utils";
import { KeyTip } from "./KeyTip";
import { Tooltip } from "./Tooltip";
import { useLiveQuick } from "./useLiveQuick";

/** Ends the pause. It always sits on brass. */
export function BackButton({
  icon,
  iconOnly = false,
  className,
  ...rest
}: {
  /** The size of the icon. */
  icon: string;
  iconOnly?: boolean;
  className?: string;
} & RefAttributes<HTMLButtonElement>) {
  const t = useT();
  const { returning, pauseButton } = useLiveQuick();
  const label = t("golive.brb.back");
  const button = (
    <button
      type="button"
      aria-label={iconOnly ? label : undefined}
      aria-busy={returning || undefined}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center bg-brass-ink font-display text-brass transition-opacity focus-visible:outline-brass-ink!",
        returning ? "cursor-default opacity-70" : "hover:opacity-90",
        className,
      )}
      {...pauseButton}
      {...rest}
    >
      {returning ? (
        <Loader2 className={cn(icon, "animate-spin")} aria-hidden />
      ) : (
        <Play className={cn(icon, "fill-current")} aria-hidden />
      )}
      {!iconOnly && label}
      <KeyTip of="brbShortcut" beside={iconOnly} />
    </button>
  );
  return iconOnly ? (
    <Tooltip side="right" content={label}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}
