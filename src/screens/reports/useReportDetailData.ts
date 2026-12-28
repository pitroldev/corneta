import type { DownloadFormat } from "../../lib/export/selected";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import { buildReplayIndex } from "../../lib/replay";
import { withReportMarkers } from "../../lib/report";
import { setCachedSummary } from "../../lib/summaryCache";
import { ReportClient } from "../../lib/reportClient";
import type { ReportDetailResult } from "../../lib/reportTasks";
import type { ChatPage } from "../../lib/replayChatPage";
import type { SessionMarker } from "../../lib/types";
import { deleteRecording, useRecordingBack } from "./deleteLive";

const EMPTY_CHAT: ChatPage = {
  messages: [],
  gaps: [],
  start: 0,
  end: 0,
  total: 0,
  validFrom: null,
  validUntil: null,
};

export function useReportDetailData(id: string) {
  const { t, locale } = useI18n();
  const [loaded, setLoaded] = useState<ReportDetailResult | null | "loading">(
    "loading",
  );
  const [chat, setChat] = useState(EMPTY_CHAT);
  const [checkingChat, setCheckingChat] = useState(false);
  const [recordingsDeleted, setRecordingsDeleted] = useState(false);
  const [revision, setRevision] = useState(0);
  const cameBack = useRecordingBack((times) => times[id]);
  const clientRef = useRef<ReportClient | null>(null);
  const readChatPage = useCallback(
    (epoch: number) =>
      clientRef.current?.run({ kind: "chatPage", epoch }) ??
      Promise.resolve(EMPTY_CHAT),
    [],
  );
  const reload = useCallback(() => setRevision((current) => current + 1), []);

  const addMarker = useCallback(
    (marker: SessionMarker) => {
      setLoaded((current) => {
        if (!current || current === "loading") return current;
        const markers = [...current.data.markers, marker].sort(
          (a, b) => a.t - b.t,
        );
        return {
          ...current,
          data: { ...current.data, markers },
          analysis: withReportMarkers(current.analysis, markers, t),
        };
      });
    },
    [t],
  );

  const chatGeneration = useRef(0);
  const removeRecording = useCallback(async () => {
    if (!(await deleteRecording(id, t))) return;
    chatGeneration.current++;
    setRecordingsDeleted(true);
    setChat(EMPTY_CHAT);
    void clientRef.current?.run({ kind: "clearChat" }).catch(() => {});
    setLoaded((current) =>
      !current || current === "loading"
        ? current
        : { ...current, data: { ...current.data, recordings: [] } },
    );
  }, [id, t]);

  const setOffset = useCallback((offsetMs: number) => {
    setLoaded((current) =>
      !current || current === "loading" || current.data.offsetMs === offsetMs
        ? current
        : { ...current, data: { ...current.data, offsetMs } },
    );
  }, []);

  useEffect(() => {
    let alive = true;
    const generation = ++chatGeneration.current;
    const client = new ReportClient();
    clientRef.current = client;
    // Read once more, the same report stays on the screen until the new reading takes its place.
    setLoaded((current) => current ?? "loading");
    setChat(EMPTY_CHAT);
    setCheckingChat(false);
    void (async () => {
      try {
        const raw = await api.readSessionBytes(id);
        if (!alive) return;
        const result = await client.run({
          kind: "analyze",
          raw,
          locale,
        });
        if (!alive) return;
        if (!result) {
          setLoaded(null);
          return;
        }
        const checkChat = result.data.recordings.some(
          (rec) => rec.endT > rec.t,
        );
        setRecordingsDeleted(false);
        // Keep the rest of the report available while the worker checks the full chat.
        setLoaded(
          checkChat
            ? { ...result, analysis: { ...result.analysis, highlights: [] } }
            : result,
        );
        if (result.data.meta.endedAt != null)
          setCachedSummary(id, result.summary);
        // Load detail first; navigation terminates pending worker work.
        if (checkChat) {
          setCheckingChat(true);
          let highlights = result.analysis.highlights;
          try {
            const raw = await api.readSessionBytes(id, true);
            if (
              alive &&
              generation === chatGeneration.current &&
              raw.byteLength > 0
            ) {
              const next = await client.run({
                kind: "chat",
                raw,
                epoch: result.data.meta.startedAt,
              });
              if (alive && generation === chatGeneration.current) {
                setChat(next);
                if (next.highlights) highlights = next.highlights;
              }
            }
          } catch {
            /* Missing chat must not prevent loading the session. */
          }
          if (!alive) return;
          setCheckingChat(false);
          setLoaded((current) =>
            current && current !== "loading"
              ? { ...current, analysis: { ...current.analysis, highlights } }
              : current,
          );
        }
      } catch {
        if (alive) setLoaded(null);
      }
    })();
    return () => {
      alive = false;
      if (clientRef.current === client) clientRef.current = null;
      client.dispose();
    };
  }, [id, revision, cameBack, locale]);

  const parsed = loaded && loaded !== "loading" ? loaded.data : null;
  const analysis = loaded && loaded !== "loading" ? loaded.analysis : null;
  const recordings = parsed?.recordings;
  const clockJumps = parsed?.clockJumps;
  const offsetMs = parsed?.offsetMs;
  const replayIndex = useMemo(
    () =>
      recordings
        ? buildReplayIndex(recordings, clockJumps ?? [], offsetMs ?? 0)
        : null,
    [recordings, clockJumps, offsetMs],
  );

  const exportReport = useCallback(
    async (format: DownloadFormat, anonymous: boolean) => {
      if (!parsed || !clientRef.current) throw new Error("report_not_loaded");
      return clientRef.current.run({
        kind: "export",
        locale,
        format,
        anonymous,
        changes: {
          markers: parsed.markers,
          offsetMs: parsed.offsetMs,
          recordingsDeleted,
        },
      });
    },
    [parsed, locale, recordingsDeleted],
  );
  return {
    exportReport,
    data: loaded === "loading" ? ("loading" as const) : parsed,
    analysis,
    replayIndex,
    chat,
    checkingChat,
    readChatPage,
    recordingsDeleted,
    reload,
    addMarker,
    removeRecording,
    setOffset,
  };
}
