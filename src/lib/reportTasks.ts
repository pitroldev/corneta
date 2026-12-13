import { loadI18n } from "./i18n/core";
import { reactionPeaks, type ClipSignal } from "./clipSuggestions";
import type { Locale } from "./i18n/locale";
import {
  analyze,
  analyzeSummary,
  analyzeHistoryRow,
  clipEligibility,
  withReportMarkers,
  parseSession,
  parseChatSession,
  reportHighlights,
  type Translate,
  summarize,
  type ReportAnalysis,
} from "./report";
import type { SessionData, SessionMeta, SessionSummary } from "./types";
import { historyCells, type Cell } from "./export/csv";
import { selectedReportExport, type DownloadFormat } from "./export/selected";
import { replayChatPage } from "./replayChatPage";
import type { ChatPage } from "./replayChatPage";

export type ReportTask =
  | { kind: "analyze"; raw: string | ArrayBuffer; locale: Locale }
  | { kind: "summary"; raw: string | ArrayBuffer; locale: Locale }
  | {
      kind: "historyRow";
      raw: string | ArrayBuffer;
      locale: Locale;
      meta: SessionMeta;
    }
  | { kind: "chat"; raw: string | ArrayBuffer; epoch: number }
  | { kind: "clearChat" }
  | { kind: "chatPage"; epoch: number }
  | {
      kind: "export";
      changes: Pick<SessionData, "markers" | "offsetMs"> & {
        recordingsDeleted: boolean;
      };
      locale: Locale;
      format: DownloadFormat;
      anonymous: boolean;
    };

export interface ReportSummaryResult {
  summary: SessionSummary;
  complete: boolean;
}

export interface ReportDetailResult {
  data: SessionData;
  analysis: ReportAnalysis;
  summary: SessionSummary;
}

export interface ReportResultByKind {
  analyze: ReportDetailResult | null;
  summary: ReportSummaryResult | null;
  historyRow: Cell[] | null;
  chat: ChatPage & { highlights?: ReportAnalysis["highlights"] };
  chatPage: ChatPage;
  clearChat: null;
  export: Omit<Awaited<ReturnType<typeof selectedReportExport>>, "content"> & {
    content: Uint8Array<ArrayBuffer>;
  };
}

export type ReportTaskResult = ReportResultByKind[ReportTask["kind"]];

const encoder = new TextEncoder();

export function createReportTaskRunner() {
  let detail: ReportDetailResult | null = null;
  let translate: Translate | undefined;
  let signals: ClipSignal[] | undefined;
  let chat: ReturnType<typeof parseChatSession> = { messages: [], gaps: [] };
  function runReportTask<Task extends ReportTask>(
    task: Task,
  ): Promise<ReportResultByKind[Task["kind"]]>;
  async function runReportTask(task: ReportTask): Promise<ReportTaskResult> {
    if (task.kind === "clearChat") {
      chat = { messages: [], gaps: [] };
      return null;
    }
    if (task.kind === "chat") {
      chat = parseChatSession(task.raw);
      chat.gaps.sort((a, b) => a.t - b.t);
      const page = replayChatPage(chat, task.epoch);
      if (!detail || !translate || !chat.messages.length) return page;
      signals = reactionPeaks(
        chat.messages,
        chat.gaps,
        clipEligibility(detail.data),
      );
      const highlights = reportHighlights(detail.data, translate, signals);
      detail.analysis = { ...detail.analysis, highlights };
      return { ...page, highlights };
    }
    if (task.kind === "chatPage") return replayChatPage(chat, task.epoch);
    const i18n = await loadI18n(task.locale);
    if (task.kind === "export") {
      if (!detail) throw new Error("report_not_loaded");
      const { markers, offsetMs, recordingsDeleted } = task.changes;
      const data = {
        ...detail.data,
        markers,
        offsetMs,
        recordings: recordingsDeleted ? [] : detail.data.recordings,
      };
      const analysis = withReportMarkers(detail.analysis, markers, i18n.t);
      const file = await selectedReportExport(
        data,
        analysis,
        i18n,
        task.format,
        task.anonymous,
        signals,
      );
      return { ...file, content: encoder.encode(file.content) };
    }
    if (task.kind === "analyze") {
      detail = null;
      signals = undefined;
      translate = i18n.t;
      chat = { messages: [], gaps: [] };
    }
    const data = parseSession(task.raw, i18n.t);
    if (!data) return null;
    if (task.kind === "historyRow")
      return historyCells({
        meta: { ...task.meta, ...data.meta },
        analysis: analyzeHistoryRow(data, i18n.t),
      });
    if (task.kind === "summary")
      return {
        summary: summarize(data, analyzeSummary(data, i18n.t)),
        complete: data.meta.endedAt != null,
      };
    const analysis = analyze(data, i18n.t);
    detail = { data, analysis, summary: summarize(data, analysis) };
    // Keep full samples available for export without copying process data into the webview.
    const samples = data.samples.map((sample) =>
      sample.apps ? { ...sample, apps: undefined } : sample,
    );
    return { ...detail, data: { ...data, samples } };
  }
  return runReportTask;
}
