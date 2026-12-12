import { I18nProvider, useI18n } from "../lib/i18n";
import { useRef, useCallback, useLayoutEffect, useState } from "react";
import { ReportLibraryCache } from "../lib/reportLibraryCache";
import { ReportDetail } from "./reports/ReportDetail";
import { ReportsList } from "./reports/ReportsList";
import { useReportSessions } from "./reports/useReportSessions";
import { useReportSummaries } from "./reports/useReportSummaries";
import type { ComponentProps } from "react";

function ReportLibrary({
  cache,
  ...props
}: Omit<ComponentProps<typeof ReportsList>, "summaries"> & {
  cache: ReportLibraryCache;
}) {
  const summaries = useReportSummaries(props.sessions, cache);
  return <ReportsList {...props} summaries={summaries} />;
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [summaryCache] = useState(() => new ReportLibraryCache());
  const { sessions, error, refresh } = useReportSessions();
  const restore = useRef<string | null>(null);
  const selectReport = useCallback((id: string) => {
    restore.current = id;
    setSelectedId(id);
  }, []);
  const closeReport = useCallback(() => setSelectedId(null), []);
  const handleDeleted = useCallback(() => {
    setSelectedId(null);
    void refresh();
  }, [refresh]);

  // Reset shared shell scroll before painting another report or the list.
  useLayoutEffect(() => {
    const scroller = document.getElementById("screen-scroll");
    if (!scroller) return;
    scroller.scrollTop = 0;
    scroller.scrollLeft = 0;
    if (!selectedId && restore.current) {
      const item = scroller.querySelector<HTMLElement>(
        '[data-session="' + CSS.escape(restore.current) + '"]',
      );
      (item ?? scroller.querySelector<HTMLElement>("button"))?.focus();
      restore.current = null;
    }
  }, [selectedId]);

  if (selectedId) {
    const index =
      sessions?.findIndex((session) => session.id === selectedId) ?? -1;
    const previousId = (index >= 0 ? sessions?.[index + 1]?.id : null) ?? null;
    return (
      <ReportDetail
        key={selectedId}
        id={selectedId}
        previousId={previousId}
        onBack={closeReport}
        onDeleted={handleDeleted}
      />
    );
  }

  return (
    <ReportLibrary
      cache={summaryCache}
      sessions={sessions}
      error={error}
      onRetry={() => void refresh()}
      onSelect={selectReport}
    />
  );
}
