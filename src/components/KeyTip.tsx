import { useKeyTips } from "../lib/keyTips";
import { shortcutLabel, type ShortcutSetting } from "../lib/shortcuts";
import { useStore } from "../lib/store";
import { cn } from "../lib/utils";
import { KeyCap } from "./Keys";

/** While Alt is held, the keys that do the same as the button around it, which has to be `relative`. */
export function KeyTip({
  of,
  beside = false,
}: {
  of: ShortcutSetting;
  /** For a button that is narrower than its keys. */
  beside?: boolean;
}) {
  const shown = useKeyTips((tips) => tips.shown && !tips.byDesktop);
  const value = useStore((s) => s.config?.settings[of]);
  if (!shown || !value) return null;
  return (
    <KeyCap
      aria-hidden
      className={cn(
        "pointer-events-none absolute z-10 bg-ink text-night",
        beside
          ? "left-full top-1/2 ml-1.5 -translate-y-1/2"
          : "bottom-[calc(50%+10px)] right-2",
      )}
    >
      {shortcutLabel(value)}
    </KeyCap>
  );
}
