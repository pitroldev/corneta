import { useState } from "react";
import { FolderOpen, Gauge, MoreHorizontal, Timer, Trash2 } from "lucide-react";
import { useT } from "../../lib/i18n";
import { MenuItem, MenuNote, Popup } from "../Popup";
import { IconButton } from "../ui";
import { ReplayLoadingDetails } from "./ReplayLoadingDetails";
import type { ReplayStartupDiagnostic } from "./startupDiagnostics";

/** What the video offers besides watching, marking and cutting it. */
export function ReplayMenu({
  diagnostic,
  deleting,
  onFolder,
  onSync,
  onDelete,
}: {
  diagnostic?: ReplayStartupDiagnostic;
  deleting: boolean;
  onFolder: () => void;
  onSync: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  const [details, setDetails] = useState(false);
  return (
    <Popup
      menu
      label={t("replay.more")}
      className="w-80"
      trigger={(props) => (
        <IconButton label={t("replay.more")} {...props}>
          <MoreHorizontal className="size-5" />
        </IconButton>
      )}
    >
      <MenuItem icon={FolderOpen} onClick={onFolder}>
        {t("replay.folder")}
      </MenuItem>
      <MenuItem icon={Timer} onClick={onSync}>
        {t("replay.sync")}
      </MenuItem>
      {diagnostic && (
        <MenuItem
          icon={Gauge}
          checked={details}
          onClick={() => setDetails(!details)}
        >
          {t("replay.diagnostics")}
        </MenuItem>
      )}
      <MenuItem icon={Trash2} danger disabled={deleting} onClick={onDelete}>
        {t("replay.delete.cta")}
      </MenuItem>
      <MenuNote>
        {details && diagnostic ? (
          <ReplayLoadingDetails diagnostic={diagnostic} />
        ) : (
          t("replay.shortcuts")
        )}
      </MenuNote>
    </Popup>
  );
}
