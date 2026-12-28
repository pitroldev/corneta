import type { I18n } from "./i18n";
import type { Highlight } from "./report";
import type { SessionMarker } from "./types";

export interface ReportMoment {
  id: string;
  t: number;
  kind: Highlight["kind"] | "marker" | "peak";
  text: string;
  /** Tells the replay where to start: a chat reaction comes after what caused it. */
  highlight?: Highlight;
}

/** Which kinds come first when only a few moments fit. */
const KINDS: ReportMoment["kind"][] = [
  "peak",
  "marker",
  "raid",
  "chat",
  "alert",
  "viewers",
];
const TOP = 4;
/** Closer than this, two moments look like a single point on the chart. */
const APART_MS = 40_000;

/** What happened in the live, in order: its highlights, what the streamer marked and the peak. */
export function reportMoments(
  {
    highlights,
    markers,
    peak,
  }: {
    highlights: readonly Highlight[];
    markers: readonly SessionMarker[];
    peak: { t: number; viewers: number } | null;
  },
  { t, fmt }: Pick<I18n, "t" | "fmt">,
): ReportMoment[] {
  const found: Omit<ReportMoment, "id">[] = [
    ...highlights.map((highlight) => ({
      t: highlight.t,
      kind: highlight.kind,
      text: highlight.reason,
      highlight,
    })),
    ...markers.map((marker) => ({
      t: marker.t,
      kind: "marker" as const,
      text: marker.label,
    })),
  ];
  if (peak && peak.viewers > 0)
    found.push({
      t: peak.t,
      kind: "peak",
      text: t("reports.moment.peak", { n: fmt.num(peak.viewers) }),
    });
  const seen = new Map<string, number>();
  return found
    .sort((a, b) => a.t - b.t)
    .map((moment) => {
      const place = `${moment.kind}-${moment.t}`;
      const copy = seen.get(place) ?? 0;
      seen.set(place, copy + 1);
      return { ...moment, id: copy ? `${place}-${copy}` : place };
    });
}

/** The few that tell the live best: the strongest of each kind before a second one of any. */
export function topMoments(moments: readonly ReportMoment[]): ReportMoment[] {
  // A button that reveals a single moment takes as much room as the moment.
  if (moments.length <= TOP + 1) return [...moments];
  const kinds = KINDS.map((kind) =>
    moments
      .filter((moment) => moment.kind === kind)
      .sort(
        (a, b) =>
          (b.highlight?.score ?? 0) - (a.highlight?.score ?? 0) || a.t - b.t,
      ),
  );
  const ranked = moments.flatMap((_, round) =>
    kinds.flatMap((kind) => kind[round] ?? []),
  );
  const picked: ReportMoment[] = [];
  const crowded: ReportMoment[] = [];
  for (const moment of ranked)
    (picked.some((other) => Math.abs(other.t - moment.t) < APART_MS)
      ? crowded
      : picked
    ).push(moment);
  return [...picked, ...crowded].slice(0, TOP).sort((a, b) => a.t - b.t);
}
