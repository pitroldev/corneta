import { I18nProvider, useI18n } from "../lib/i18n";
import {
  useRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { api } from "../lib/api";
import { liveOnAir, type LiveRow } from "../lib/lives";
import { ReportLibraryCache } from "../lib/reportLibraryCache";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import type { SessionMeta } from "../lib/types";
import { errMsg } from "../lib/utils";
import { deleteLive } from "./reports/deleteLive";
import { ReportDetail } from "./reports/ReportDetail";
import { FIRST_VIEW, ReportsList, type ListView } from "./reports/ReportsList";
import { useLives } from "./reports/useLives";
import { useReportSessions } from "./reports/useReportSessions";
import { useReportSummaries } from "./reports/useReportSummaries";
import type { ComponentProps } from "react";

const rowOf = (id: string) =>
  document.querySelector<HTMLElement>(
    `#screen-scroll [data-session="${CSS.escape(id)}"]`,
  );

/** The live beside this one on the list, which gets the focus once this one is gone. */
function neighbor(id: string): HTMLElement | undefined {
  const lives = [
    ...document.querySelectorAll<HTMLElement>("#screen-scroll [data-session]"),
  ];
  const at = lives.findIndex((live) => live.dataset.session === id);
  return lives[at + 1] ?? lives[at - 1];
}

function ReportLibrary({
  cache,
  ...props
}: Omit<ComponentProps<typeof ReportsList>, "summaries">) {
  const summaries = useReportSummaries(props.sessions, cache);
  return <ReportsList {...props} summaries={summaries} cache={cache} />;
}

export function ReportsScreen() {
  const { locale } = useI18n();
  return (
    <I18nProvider language={locale} scope="reports">
      <ReportsContent />
    </I18nProvider>
  );
}
function ReportsContent() {
  const { t } = useI18n();
  const [selected, setSelected] = useState<SessionMeta | null>(null);
  const selectedId = selected?.id ?? null;
  const [view, setView] = useState<ListView>(FIRST_VIEW);
  const [summaryCache] = useState(() => new ReportLibraryCache());
  const { sessions, error, refresh } = useReportSessions();
  const lives = useLives(sessions);
  const running = useStore(
    ({ snapshot }) =>
      snapshot.state === "live" || snapshot.state === "starting",
  );
  const onAir = running ? liveOnAir(sessions, lives) : null;
  const unseen = useStore((state) => state.unseenReport);
  const markReportSeen = useStore((state) => state.markReportSeen);
  // A live can also end while its report shows up in the open list.
  useEffect(() => {
    if (!selectedId) markReportSeen();
  }, [selectedId, unseen, markReportSeen]);
  const restore = useRef<string | null>(null);
  const beside = useRef<string | null>(null);
  const selectReport = useCallback(
    (id: string) => {
      restore.current = id;
      beside.current = neighbor(id)?.dataset.session ?? null;
      setSelected(sessions?.find((session) => session.id === id) ?? null);
    },
    [sessions],
  );
  const reportRequest = useStore((state) => state.reportRequest);
  const openReport = useStore((state) => state.openReport);
  const lookedAgain = useRef<string | null>(null);
  useEffect(() => {
    if (!reportRequest || !sessions) return;
    const session = sessions.find(({ id }) => id === reportRequest);
    // A live that has just ended or come back is not in the list read before that.
    if (!session && lookedAgain.current !== reportRequest) {
      lookedAgain.current = reportRequest;
      void refresh();
      return;
    }
    lookedAgain.current = null;
    openReport(null);
    restore.current = reportRequest;
    setSelected(session ?? null);
  }, [reportRequest, sessions, openReport, refresh]);
  const closeReport = useCallback(() => setSelected(null), []);
  const onList = useRef(false);
  useEffect(() => {
    onList.current = !selectedId;
    return () => {
      onList.current = false;
    };
  }, [selectedId]);
  const deleteOpen = async ({ id }: SessionMeta, name: string) => {
    // By the time it comes back, the streamer may be reading something else.
    const reopen = () => onList.current && openReport(id);
    if (!(await deleteLive(id, name, t, reopen))) return;
    restore.current = beside.current ?? restore.current;
    setSelected(null);
  };
  const pin = useCallback(
    async (id: string, pinned: boolean) => {
      try {
        await api.setSessionPinned(id, pinned);
        toast.success(t(pinned ? "lives.pin.done" : "lives.pin.undone"));
      } catch (error) {
        toast.error(errMsg(error));
      }
      await refresh();
    },
    [refresh, t],
  );
  const cameBack = useRef<string | null>(null);
  const deleteListed = useCallback(
    async ({ id }: LiveRow, name: string) => {
      const next = neighbor(id);
      const show = () => {
        cameBack.current = id;
        void refresh();
      };
      if (await deleteLive(id, name, t, show)) next?.focus();
    },
    [refresh, t],
  );
  useEffect(() => {
    const row = cameBack.current && rowOf(cameBack.current);
    if (!row) return;
    cameBack.current = null;
    row.focus();
  }, [sessions, lives]);

  // Reset shared shell scroll before painting another report or the list.
  useLayoutEffect(() => {
    const scroller = document.getElementById("screen-scroll");
    if (!scroller) return;
    scroller.scrollTop = 0;
    scroller.scrollLeft = 0;
    if (!selectedId && restore.current) {
      const item = rowOf(restore.current);
      (item ?? scroller.querySelector<HTMLElement>("button"))?.focus();
      restore.current = null;
    }
  }, [selectedId]);

  if (selected)
    return (
      <ReportDetail
        key={selected.id}
        session={
          sessions?.find((session) => session.id === selected.id) ?? selected
        }
        lives={lives}
        onAir={onAir === selected.id}
        onPin={(pinned) => void pin(selected.id, pinned)}
        onBack={closeReport}
        onDelete={(name) => void deleteOpen(selected, name)}
      />
    );

  return (
    <ReportLibrary
      cache={summaryCache}
      sessions={sessions}
      lives={lives}
      onAir={onAir}
      error={error}
      view={view}
      onView={setView}
      onRetry={() => void refresh()}
      onSelect={selectReport}
      onPin={pin}
      onDelete={deleteListed}
    />
  );
}
