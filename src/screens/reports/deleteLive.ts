import { create } from "zustand";
import { api } from "../../lib/api";
import type { I18n } from "../../lib/i18n";
import { isRunning } from "../../lib/liveTargets";
import { sayDeleted } from "../../lib/removal";
import { ignoreSecondClick } from "../../lib/secondClick";
import { useStore } from "../../lib/store";
import { dropCachedSummary } from "../../lib/summaryCache";
import { toast } from "../../lib/toast";
import type { VideoLeft } from "../../lib/types";
import { errMsg } from "../../lib/utils";

/** How many times the recording of each live came back, for the report that is on the screen. */
export const useRecordingBack = create<Record<string, number>>(() => ({}));

type Part = "live" | "recording";

/**
 * What is on its way out: another click on it before it leaves the screen is the same deletion. Each
 * one has what is left to do if it comes back.
 */
const leaving = new Map<string, (() => void)[]>();
const keyOf = (id: string, part: Part) => `${part}:${id}`;

/** What the notice of a deletion needs to know. */
interface Offer {
  bringBack: () => void;
  forGood: () => void;
  /** The videos that it does not touch. */
  notes: string[];
}

/**
 * Hides one part of a live and has `show` offer the way back. Its files only leave the disk once
 * that is over. False when nothing was deleted.
 */
async function setAside(
  id: string,
  part: Part,
  t: I18n["t"],
  onBack: () => void,
  show: (offer: Offer) => void,
  deleteIt: () => Promise<void>,
): Promise<boolean> {
  const over = (cameBack = false) => {
    const left = leaving.get(keyOf(id, part));
    leaving.delete(keyOf(id, part));
    if (cameBack) left?.forEach((finish) => finish());
  };
  let left: VideoLeft[];
  try {
    left = await api.setSessionAside(id, part, true);
  } catch (error) {
    over(true);
    toast.error(errMsg(error));
    return false;
  }
  const bringBack = (): void =>
    void api.setSessionAside(id, part, false).then(
      () => {
        over(true);
        onBack();
      },
      // Someone wants it, so nothing deletes it while Corneta is open.
      (error: unknown) => {
        toast.stuck(errMsg(error), t("core.undo.retry"), bringBack);
      },
    );
  show({
    bringBack,
    forGood: () => void deleteIt().finally(() => over()),
    notes: left.map(({ kind, folder }) =>
      t(`replay.delete.${kind}`, { folder }),
    ),
  });
  return true;
}

/** A live that could not be deleted returns to the list. False when nothing was deleted. */
export async function deleteLive(
  id: string,
  name: string,
  t: I18n["t"],
  onBack: () => void,
): Promise<boolean> {
  if (leaving.has(keyOf(id, "live"))) return false;
  leaving.set(keyOf(id, "live"), []);
  ignoreSecondClick();
  const at = performance.now();
  const last = useStore.getState().ended;
  const ended = last?.id === id ? last : null;
  // Its summary leaves and returns with it, unless another live took the screen.
  const showSummary = () => {
    const now = useStore.getState();
    if (ended && !now.ended && !isRunning(now.snapshot))
      useStore.setState({ ended });
  };
  const deleted = await setAside(
    id,
    "live",
    t,
    () => {
      showSummary();
      onBack();
    },
    ({ bringBack, ...offer }) =>
      sayDeleted(t, name, bringBack, { ...offer, at }),
    () =>
      api.deleteSession(id).then(
        () => dropCachedSummary(id),
        () => {
          showSummary();
          toast.errorAction(
            t("reports.detail.delete.error"),
            t("reports.list.openFolder"),
            () => void api.openSessionsDir(),
          );
        },
      ),
  );
  if (deleted && ended && useStore.getState().ended === ended)
    useStore.getState().closeEnded();
  return deleted;
}

/** The same for the recording alone; the report stays. */
export async function deleteRecording(
  id: string,
  t: I18n["t"],
): Promise<boolean> {
  if (leaving.has(keyOf(id, "recording"))) return false;
  leaving.set(keyOf(id, "recording"), []);
  const at = performance.now();
  const back = () =>
    useRecordingBack.setState((times) => ({ [id]: (times[id] ?? 0) + 1 }));
  const live = keyOf(id, "live");
  const deleteIt = async (): Promise<void> => {
    try {
      if (!leaving.has(live)) await api.deleteSessionRecordings(id);
    } catch {
      back();
      toast.errorAction(
        t("replay.delete.error"),
        t("replay.folder"),
        () => void api.openRecordingFolder(),
      );
      return;
    }
    // The live deleted after it takes it along and answers for both, unless it comes back.
    leaving.get(live)?.push(() => void deleteIt());
  };
  return setAside(
    id,
    "recording",
    t,
    back,
    (offer) =>
      toast.deleted(
        { message: t("replay.delete.done"), ...offer, at },
        t("core.undo"),
      ),
    deleteIt,
  );
}
