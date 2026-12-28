import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import {
  cachedHistoryCells,
  historyCsv,
  type Cell,
} from "../../lib/export/csv";
import { fileStamp, useI18n } from "../../lib/i18n";
import { ReportClient } from "../../lib/reportClient";
import type { ReportLibraryCache } from "../../lib/reportLibraryCache";
import { toast } from "../../lib/toast";
import type { SessionMeta } from "../../lib/types";
import { errMsg } from "../../lib/utils";

/** Writes one line per live to a spreadsheet, reading the reports one at a time. */
export function useHistoryCsv(cache: ReportLibraryCache) {
  const i18n = useI18n();
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const active = useRef<ReportClient | null>(null);
  const stop = useCallback(() => {
    active.current?.dispose();
    active.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const run = async (sessions: readonly SessionMeta[]) => {
    if (active.current) return;
    const { t, tp } = i18n;
    const total = sessions.length;
    setProgress({ done: 0, total });
    const worker = (active.current = new ReportClient());
    try {
      const rows: Cell[][] = [];
      let unreadable = 0;
      const summaries = await cache.historySnapshot(sessions, (ids) =>
        api.sessionRevisions(ids),
      );
      for (const meta of sessions) {
        if (active.current !== worker) return;
        try {
          let cells = cachedHistoryCells(meta, summaries[meta.id], t);
          if (!cells) {
            const raw = await api.readSessionBytes(meta.id);
            if (active.current !== worker) return;
            cells = await worker.run({
              kind: "historyRow",
              raw,
              locale: i18n.locale,
              meta,
            });
          }
          if (cells) rows.push(cells);
          else unreadable++;
        } catch {
          unreadable++;
        }
        if (active.current === worker)
          setProgress({ done: rows.length + unreadable, total });
      }
      if (active.current !== worker) return;
      if (!rows.length) {
        toast.error(t("reports.history.error.none"));
        return;
      }
      const saved = await api.saveTextFile({
        name: `${t("reports.file.history")}-${fileStamp(Date.now())}.csv`,
        label: t("reports.download.csv.label"),
        ext: "csv",
        content: historyCsv(rows, i18n),
      });
      if (saved && active.current === worker)
        toast.success(
          unreadable
            ? tp("reports.history.ok.some", unreadable, { n: rows.length })
            : tp("reports.history.ok.all", rows.length),
        );
    } catch (error) {
      if (active.current === worker)
        toast.error(t("reports.history.error.save", { err: errMsg(error) }));
    } finally {
      worker.dispose();
      if (active.current === worker) {
        active.current = null;
        setProgress(null);
      }
    }
  };

  return {
    /** Null while no spreadsheet is being written. */
    progress,
    run,
    cancel: () => {
      stop();
      setProgress(null);
      toast.info(i18n.t("reports.history.stopped"));
    },
  };
}
