import { useI18n } from "../../lib/i18n";
import { presetOf } from "../../lib/platforms";
import { wireKbps, type ModePlan } from "../../lib/quality";
import { useStore } from "../../lib/store";
import { cn, readableOn } from "../../lib/utils";
import { namesOf } from "./words";

/** How the upload is shared between the platforms, against what the internet takes with room to spare. */
export function UploadRuler({
  plan,
  measuring,
  onMeasure,
}: {
  plan: ModePlan;
  measuring: boolean;
  onMeasure: () => void;
}) {
  const { t, fmt } = useI18n();
  const uploadMbps = useStore((s) => s.uploadMbps);
  const onAir = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const { arrivals, cost, fit } = plan;
  const usedMbps = cost.uploadKbps / 1000;
  const scaleMbps = Math.max(uploadMbps ?? 0, usedMbps, 1);
  const names = namesOf(
    arrivals.map((a) => a.target),
    t,
  );
  const used = fmt.dec(usedMbps);
  const sum =
    fit === "unknown"
      ? t("encoding.ruler.unmeasuredTotal", { used })
      : t(`encoding.ruler.fit.${fit}`, { used, total: fmt.dec(uploadMbps!) });

  return (
    <div className="rounded-lg bg-surface px-4 py-3.5 text-sm">
      <div className="flex flex-wrap items-center gap-x-2">
        <p
          className={cn(
            "font-semibold tabular-nums",
            fit === "ok" && "text-ok",
            fit === "warn" && "text-warn",
            fit === "bad" && "text-bad",
          )}
        >
          {arrivals.length > 0
            ? sum
            : uploadMbps !== null &&
              t("encoding.ruler.measured", { mbps: fmt.dec(uploadMbps) })}
        </p>
        {onAir ? (
          <p className="text-xs text-ink-faint">{t("encoding.upload.onair")}</p>
        ) : (
          <button
            type="button"
            onClick={onMeasure}
            disabled={measuring}
            className="min-h-8 rounded px-1 text-xs font-bold text-brass-text hover:underline disabled:opacity-60"
          >
            {t(
              measuring
                ? "encoding.upload.measuring"
                : uploadMbps === null
                  ? "encoding.upload.measureNow"
                  : "encoding.upload.measureAgain",
            )}
          </button>
        )}
      </div>

      {arrivals.length > 0 && (
        <div
          className="relative mt-2 flex h-6 w-full overflow-hidden rounded-md bg-surface-3"
          role="img"
          aria-label={sum}
        >
          {arrivals.map((arrival, at) => {
            const mbps = wireKbps(plan, arrival) / 1000;
            const { color } = presetOf(arrival.target.platformId);
            return (
              <div
                key={arrival.target.id}
                className="flex h-full items-center justify-center overflow-hidden border-r border-surface px-1 text-[11px] font-bold tabular-nums"
                style={{
                  width: `${Math.max(4, (mbps / scaleMbps) * 100)}%`,
                  backgroundColor: color,
                  color: readableOn(color),
                }}
              >
                <span className="truncate">
                  {names[at]} {fmt.dec(mbps)}
                </span>
              </div>
            );
          })}
          {uploadMbps !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-ink"
              style={{
                left: `${Math.min(100, (uploadMbps / 1.2 / scaleMbps) * 100)}%`,
              }}
            />
          )}
        </div>
      )}

      {arrivals.length > 0 && uploadMbps !== null && (
        <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-ink-faint">
          <span>0 Mbps</span>
          <span className="font-semibold text-ink-muted">
            {t("encoding.ruler.safeLine", {
              mbps: fmt.dec(uploadMbps / 1.2),
            })}
          </span>
          <span>{fmt.dec(scaleMbps, 0)} Mbps</span>
        </div>
      )}
    </div>
  );
}
