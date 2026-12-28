import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import { Slider } from "../Slider";

const FURTHEST_MS = 30_000;

/** Moves the recording against the report, for a clock that was off when they were made. */
export function SyncControl({
  sessionId,
  offsetMs,
  onTry,
  onChange,
}: {
  sessionId: string;
  offsetMs: number;
  /** Every step of a drag. */
  onTry: (offsetMs: number) => void;
  /** Where it stopped. */
  onChange: (offsetMs: number) => void;
}) {
  const { t, fmt } = useI18n();
  const label = t("replay.offset.label");
  const save = (ms: number) => {
    onChange(ms);
    // The report follows the new value even when it cannot be kept for the next time.
    void api.setSessionOffset(sessionId, ms).catch(() => {});
  };
  return (
    <div className="flex min-h-8 items-center gap-3 text-[13px] text-ink-muted">
      <span className="font-semibold">{label}</span>
      <Slider
        aria-label={label}
        showValue={false}
        formatValue={(value) => `${fmt.dec(value / 1000, 1)} s`}
        min={-FURTHEST_MS}
        max={FURTHEST_MS}
        step={100}
        value={offsetMs}
        onPreview={(ms) => {
          if (ms !== null) onTry(ms);
        }}
        onChange={save}
        className="flex-1"
      />
      <span className="w-14 text-right tabular-nums text-ink">
        {offsetMs > 0 ? "+" : ""}
        {fmt.dec(offsetMs / 1000, 1)} s
      </span>
      {offsetMs !== 0 && (
        <button
          type="button"
          onClick={() => save(0)}
          className="min-h-8 rounded-sm font-semibold text-brass hover:underline"
        >
          {t("replay.offset.reset")}
        </button>
      )}
    </div>
  );
}
