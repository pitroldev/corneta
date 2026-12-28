import { api } from "../../../lib/api";
import type { CutEnd, CutNotice, CutRange } from "../../../lib/export/cuts";
import type { I18n, MessageKey } from "../../../lib/i18n";
import { useStore } from "../../../lib/store";
import { toast } from "../../../lib/toast";
import { errMsg } from "../../../lib/utils";
import type { CutNews } from "./news";

export const NOTICE: Record<CutNotice, MessageKey> = {
  parts: "cut.notice.parts",
  uprightOnAir: "cut.notice.uprightOnAir",
  earlyOnAir: "cut.notice.earlyOnAir",
  copiedOnAir: "cut.notice.copiedOnAir",
  hdr: "cut.notice.hdr",
  copied: "cut.notice.copied",
  long: "cut.notice.long",
  jump: "cut.notice.jump",
};

const FRAME_MS = 34;
/** The instant to look at for an end: a cut stops where it ends, so its last picture comes before. */
export const lookAt = ({ startMs, endMs }: CutRange, end: CutEnd) =>
  end === "start" ? startMs : endMs - FRAME_MS;

/** A live or a rehearsal needs the computer, and cuts take what is left. */
export const useOnAir = () =>
  useStore(
    ({ snapshot: { state }, rehearsing }) =>
      state === "live" || state === "starting" || rehearsing,
  );

export const openFolder = () =>
  void api
    .openClipsExportFolder()
    .catch((reason: unknown) => toast.error(errMsg(reason)));

/** For when the line of the cuts is out of sight, or has something else to tell. */
export function tellAbove({ title, text, opens }: CutNews, t: I18n["t"]) {
  const said = `${title} ${text}`.trim();
  if (opens) toast.action(said, t("cut.open"), openFolder);
  else toast.error(said);
}
