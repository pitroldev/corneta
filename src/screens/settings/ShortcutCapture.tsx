import { useId, useState } from "react";
import { useT } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { captureShortcut, shortcutLabel } from "../../lib/shortcuts";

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
    if (result.kind === "cancel") {
      setCapturing(false);
      setHint(null);
      return;
    }
    if (result.kind === "ignore") return;
    if (result.kind === "needsModifier" || result.kind === "unsupported") {
      setHint(result.kind);
      return;
    }
    if (result.kind !== "shortcut") return;
    onChange(result.value);
    setCapturing(false);
    setHint(null);
  };

  return (
    <button
      id={id}
      // WebKit on macOS focuses a clicked button only when its tabIndex is explicit.
      tabIndex={0}
      aria-labelledby={labelledBy ? `${labelledBy} ${id}` : undefined}
      disabled={disabled}
      onClick={() => setCapturing(true)}
      onBlur={() => {
        setCapturing(false);
        setHint(null);
      }}
      onKeyDown={onKey}
      className={cn(
        "rounded-md border-2 px-3 py-2 font-mono text-sm transition-colors",
        capturing && hint
          ? "border-warn text-warn"
          : capturing
            ? "border-brass text-brass"
            : "border-border text-ink hover:border-brass/60",
      )}
    >
      {capturing
        ? hint
          ? t(
              hint === "unsupported"
                ? "settings.hotkey.capture.unsupported"
                : "settings.hotkey.capture.needsModifier",
            )
          : t("settings.hotkey.capture.prompt")
        : (value && shortcutLabel(value)) || t("settings.hotkey.capture.idle")}
    </button>
  );
}
