import { api, START_CANCELLED } from "./api";
import type { I18n } from "./i18n";
import { needsHand } from "./liveBar";
import { useStore } from "./store";
import { isUuid } from "./telemetry-schema";
import type { DeckDesktopRequest, DeckNote } from "./types";
import { errMsg } from "./utils";

async function carryOut(
  { action, live }: DeckDesktopRequest,
  t: I18n["t"],
): Promise<DeckNote | undefined> {
  const { snapshot, stopping, start, stop } = useStore.getState();
  // The engine and telemetry take no other kind of name.
  const id = isUuid(live) ? live : undefined;
  if (action === "stop") return stop(id);
  if (snapshot.state === "live" && !stopping)
    throw new Error(t("deck.desktop.alreadyLive"));
  try {
    await start({ id });
  } catch (error) {
    // Whoever cancelled it knows, and nothing went wrong.
    if (errMsg(error).includes(START_CANCELLED)) return "cancelled";
    throw error;
  }
  return needsHand(useStore.getState()) ? "needsHand" : undefined;
}

/** A paired phone starts and stops through the same path as the GO LIVE button. */
export const answerDeck = (
  request: DeckDesktopRequest,
  t: I18n["t"],
): Promise<void> =>
  carryOut(request, t).then(
    (note) => api.deckRequestDone(request.id, true, note),
    (error: unknown) => api.deckRequestDone(request.id, false, errMsg(error)),
  );
