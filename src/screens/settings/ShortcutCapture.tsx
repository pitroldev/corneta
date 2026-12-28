import { Pencil } from "lucide-react";
import { useId, useState } from "react";
import { useT } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { captureShortcut, shortcutLabel } from "../../lib/shortcuts";

/** Whether the next keys are the ones being chosen, so a dialog around must not take them. */
export const choosingShortcut = () =>
  document.activeElement?.hasAttribute("data-choosing") ?? false;

/** Press it, then press the shortcut. */
export function ShortcutCapture({
  value,
  onChange,
  disabled = false,
  labelledBy,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  /** Id of the action's label, read together with the current shortcut. */
  labelledBy?: string;
}) {
  const t = useT();
  const id = useId();
  const [capturing, setCapturing] = useState(false);
  const [hint, setHint] = useState<"needsModifier" | "unsupported" | null>(
    null,
  );
  const stop = () => {
    setCapturing(false);
    setHint(null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!capturing || disabled || e.key === "Tab") return;
    e.preventDefault();
    const result = captureShortcut({
      code: e.code,
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      shiftKey: e.shiftKey,
      metaKey: e.metaKey,
      repeat: e.repeat,
      isComposing: e.nativeEvent.isComposing,
    });
    if (result.kind === "cancel") stop();
    else if (result.kind === "needsModifier" || result.kind === "unsupported")
      setHint(result.kind);
    else if (result.kind === "shortcut") {
      onChange(result.value);
      stop();
    }
  };

  return (
    <div className="flex flex-col items-end">
      <button
        id={id}
        type="button"
        // WebKit on macOS focuses a clicked button only when its tabIndex is explicit.
        tabIndex={0}
        aria-labelledby={labelledBy ? `${labelledBy} ${id}` : undefined}
        disabled={disabled}
        data-on-brass={capturing ? "" : undefined}
        data-choosing={capturing ? "" : undefined}
        onClick={() => setCapturing(true)}
        onBlur={stop}
        onKeyDown={onKey}
        className={cn(
          "inline-flex h-9 min-w-32 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-bold transition-colors disabled:opacity-40",
          capturing
            ? "bg-brass text-brass-ink"
            : value
              ? "bg-surface-3 text-ink hover:text-brass"
              : "border-2 border-dashed border-border text-ink-muted hover:border-ink-faint hover:text-ink",
        )}
      >
        {capturing ? (
          t("settings.hotkey.capture.prompt")
        ) : value ? (
          <>
            {shortcutLabel(value)}
            <Pencil className="size-3.5 text-ink-faint" aria-hidden />
          </>
        ) : (
          t("settings.hotkey.capture.idle")
        )}
      </button>
      <span
        role="status"
        className="text-xs font-semibold text-warn not-empty:mt-1"
      >
        {hint &&
          t(
            hint === "unsupported"
              ? "settings.hotkey.capture.unsupported"
              : "settings.hotkey.capture.needsModifier",
          )}
      </span>
    </div>
  );
}
