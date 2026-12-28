import { Check, FolderOpen, Info, TriangleAlert } from "lucide-react";
import { NoticeLine } from "../../../components/NoticeLine";
import { Button } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import type { CutNews } from "./news";
import { openFolder } from "./shared";

/** What came out of saving or, before it, what someone has to know. */
export function CutLine({
  news,
  notice,
  onRetry,
}: {
  news: CutNews | null;
  notice: string | null;
  /** Tries the ones that failed again. */
  onRetry?: () => void;
}) {
  const t = useT();
  if (news)
    return (
      <NoticeLine
        tone={news.tone}
        icon={news.tone === "ok" ? Check : TriangleAlert}
        title={news.title}
        actions={
          <>
            {onRetry && (
              <Button size="sm" variant="ghost" onClick={onRetry}>
                {t("cut.failed.retry")}
              </Button>
            )}
            {news.opens && (
              <Button size="sm" onClick={openFolder}>
                <FolderOpen className="size-4" aria-hidden />
                {t("cut.open")}
              </Button>
            )}
          </>
        }
      >
        {news.text}
      </NoticeLine>
    );
  return (
    notice && (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-pretty text-ink-muted"
      >
        <Info className="size-4 shrink-0 text-warn" aria-hidden />
        {notice}
      </p>
    )
  );
}
