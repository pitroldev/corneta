import { useId, useState } from "react";
import { useT } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { captureShortcut, shortcutLabel } from "../../lib/shortcuts";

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
        onClick={() => setCapturing(true)}
        onBlur={stop}
        onKeyDown={onKey}
        className={cn(
          "h-9 whitespace-nowrap rounded-md px-3 text-sm font-bold transition-colors disabled:opacity-40",
          capturing
            ? "bg-brass text-brass-ink"
            : value
              ? "bg-surface-3 text-ink hover:text-brass"
              : "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
        )}
      >
        {capturing
          ? t("settings.hotkey.capture.prompt")
          : (value && shortcutLabel(value)) ||
            t("settings.hotkey.capture.idle")}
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
