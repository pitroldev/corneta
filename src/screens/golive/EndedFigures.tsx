import { Tooltip } from "../../components/Tooltip";
import { useT } from "../../lib/i18n";
import type { FigureValue } from "../../lib/liveFigures";
import { cn } from "../../lib/utils";

/** The numbers of the live, in one row. */
export function EndedFigures({
  figures,
  slim,
}: {
  /** Null while nobody knows them. */
  figures: readonly FigureValue[] | null;
  slim: boolean;
}) {
  if (figures?.length === 0) return null;
  return (
    <div
      className={cn(
        "flex flex-wrap gap-y-4",
        slim ? "mt-3.5 gap-x-10" : "mt-6 gap-x-12",
      )}
      aria-hidden={figures ? undefined : true}
    >
      {figures
        ? figures.map((figure) => (
            <Figure key={figure.label} slim={slim} {...figure} />
          ))
        : [0, 1, 2].map((index) => (
            <span
              key={index}
              className={cn(
                "w-24 animate-pulse rounded bg-surface-2",
                slim ? "h-[52px]" : "h-[60px]",
              )}
            />
          ))}
    </div>
  );
}

function Figure({
  value,
  label,
  above,
  slim,
}: FigureValue & { slim: boolean }) {
  const t = useT();
  const past = above != null && above > 0 ? above : null;
  const why = past && t("reports.usual.above", { pct: past });
  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span
          className={cn(
            "font-display font-extrabold tabular-nums",
            slim ? "text-[28px]" : "text-[34px]",
            "leading-none",
          )}
        >
          {value}
        </span>
        {why && (
          <Tooltip content={why}>
            <span className="text-sm font-bold text-ok" aria-hidden>
              +{past}%
            </span>
          </Tooltip>
        )}
      </p>
      <p className={cn("text-sm text-ink-muted", slim ? "mt-1" : "mt-1.5")}>
        {label}
      </p>
      {why && <p className="sr-only">{why}</p>}
    </div>
  );
}
