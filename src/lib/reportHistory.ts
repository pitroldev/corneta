import type { MessageKey } from "./i18n";
import type { ReportAnalysis } from "./report";

// Parameterized titles can contain local process names. Keep those in the worker.
export const historyTitles = {
  clean: "analysis.verdict.clean.title",
  signal: "analysis.verdict.signal.title",
  encoding: "analysis.verdict.encoding.title",
  encodingBrief: "analysis.verdict.encoding.title.brief",
  render: "analysis.verdict.render.title",
  local: "analysis.verdict.local.title",
  network: "analysis.verdict.network.title",
  networkBrief: "analysis.verdict.network.title.brief",
  platform: "analysis.verdict.platform.title",
} as const satisfies Record<string, MessageKey>;

export function summaryMetrics(
  a: Pick<ReportAnalysis, "viewers" | "chat" | "windows">,
) {
  return {
    peakViewers: a.viewers.hasData ? a.viewers.peak : null,
    avgViewers: a.viewers.hasData ? a.viewers.avg : null,
    chatTotal: a.chat.hasData ? a.chat.total : null,
    problemWindows: a.windows.length,
  };
}

export function historyTotals(
  { subs, bits, raids, raidViewers }: ReportAnalysis["alerts"],
  followersGained: number | null,
) {
  return { subs, bits, raids, raidViewers, followersGained };
}

export interface SessionHistory extends ReturnType<typeof historyTotals> {
  durationSec: number;
  verdict: keyof typeof historyTitles;
}
