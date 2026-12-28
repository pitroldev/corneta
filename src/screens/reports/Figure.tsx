import { Tooltip } from "../../components/Tooltip";
import { useT } from "../../lib/i18n";
import type { FigureValue } from "../../lib/liveFigures";

/** A number and what it counts. */
export function Figure({ value, label, above }: FigureValue) {
  const t = useT();
  const up = above != null && above > 0;
  return (
    <span className="flex flex-col">
      <span className="flex items-baseline gap-2">
        <span className="font-display text-[26px] font-extrabold leading-none tabular-nums">
          {value}
        </span>
        {up && (
          <Tooltip content={t("reports.usual.above", { pct: above })}>
            <span className="text-xs font-bold text-ok" aria-hidden>
              +{above}%
            </span>
          </Tooltip>
        )}
      </span>
      <span className="mt-1.5 text-[13px] text-ink-muted">{label}</span>
      {up && (
        <span className="sr-only">
          {t("reports.usual.above", { pct: above })}
        </span>
      )}
    </span>
  );
}
