import type { CSSProperties } from "react";
import type { Locale } from "@/lib/i18n";
import { cn } from "../../ui";

interface Row {
  name: string;
  note?: string;
  score: number;
  /** The bar that stands out as the one to avoid. */
  weak?: boolean;
}

/** Sharpness scores from 0 to 100, with the line from which the picture counts as sharp. */
export function ScoreBars({
  locale,
  best,
  rows,
  names = 84,
}: {
  locale: Locale;
  best: string;
  rows: readonly Row[];
  /** Room for the names, in pixels. */
  names?: number;
}) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (
    <div
      className="d-scores"
      style={{ "--name": `${names}px` } as CSSProperties}
    >
      {rows.map(({ name, note, score, weak }) => (
        <p key={name} className={cn(weak && "is-weak")}>
          <b>
            {name}
            {note && <small>{note}</small>}
          </b>
          <span>
            <i style={{ "--w": `${score}%` } as CSSProperties} />
            <strong style={{ left: `${score}%` }}>
              {number.format(score)}
            </strong>
          </span>
        </p>
      ))}
      <span className="d-scores__line" aria-hidden="true">
        <small>{best}</small>
      </span>
    </div>
  );
}
