import { Download, FolderOpen, MoreHorizontal } from "lucide-react";
import { MenuItem, Popup } from "../../components/Popup";
import { IconButton } from "../../components/ui";
import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import type { SessionMeta } from "../../lib/types";
import { errMsg } from "../../lib/utils";

/** The files behind the lives on screen: a spreadsheet of them or the folder they are in. */
export function HistoryMenu({
  sessions,
  busy,
  onDownload,
}: {
  /** Newest first. */
  sessions: readonly SessionMeta[];
  busy: boolean;
  onDownload: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const count = sessions.length;
  return (
    <Popup
      menu
      label={t("reports.list.menu")}
      className="w-64"
      trigger={(props) => (
        <IconButton label={t("reports.list.menu")} {...props}>
          <MoreHorizontal className="size-5" />
        </IconButton>
      )}
    >
      <MenuItem icon={Download} disabled={!count || busy} onClick={onDownload}>
        {t("reports.history.download")}
        {count > 0 && (
          <span className="block text-xs font-medium text-ink-muted">
            {tp("reports.history.range", count, {
              count: fmt.num(count),
              first: fmt.date(sessions[count - 1].startedAt),
              last: fmt.date(sessions[0].startedAt),
            })}
          </span>
        )}
      </MenuItem>
      <MenuItem
        icon={FolderOpen}
        onClick={() =>
          void api
            .openSessionsDir()
            .catch((error: unknown) => toast.error(errMsg(error)))
        }
      >
        {t("reports.list.openFolder")}
      </MenuItem>
    </Popup>
  );
}
