import type { I18n, MessageKey } from "../../lib/i18n";
import { issueTopic } from "../../lib/platformCheck";
import { TOPIC_KEY } from "../../lib/platformCheckText";
import type { RehearsalReport, RehearsalTarget } from "../../lib/types";

export type LineTone = "ok" | "warn" | "bad" | "quiet";

const TONES: Record<RehearsalTarget["outcome"], LineTone> = {
  pending: "quiet",
  received: "ok",
  warned: "warn",
  refused: "bad",
  failed: "bad",
  skipped: "quiet",
};

/** What the rehearsal says of one destination, for its line in the list. */
export function rehearsalLine(
  report: RehearsalReport,
  targetId: string,
  t: I18n["t"],
): { tone: LineTone; text: string } | null {
  const target = report.targets.find((one) => one.targetId === targetId);
  if (!target) return null;
  // Without a picture nobody was called, so nobody refused it.
  const outcome =
    report.signalArrived || target.outcome === "skipped"
      ? target.outcome
      : "pending";
  if (outcome === "pending" && report.phase === "done") return null;
  const say = (key: MessageKey, vars?: Record<string, string>) => ({
    tone: TONES[outcome],
    text: t(key, vars),
  });
  switch (outcome) {
    case "pending":
      return say("golive.rehearsal.row.pending");
    case "received":
      return say(
        target.route === "privateBroadcast"
          ? "golive.rehearsal.row.private"
          : "golive.rehearsal.row.received",
      );
    case "warned":
      return say("golive.rehearsal.row.warned", {
        issue: t(TOPIC_KEY[issueTopic(target.issues?.[0]?.kind ?? "")]),
      });
    case "skipped":
      return target.skip === "noKey"
        ? null
        : say("golive.rehearsal.row.skipped");
    default:
      return target.detail
        ? { tone: "bad", text: target.detail }
        : say(
            outcome === "refused"
              ? "golive.rehearsal.row.refused"
              : "golive.rehearsal.row.failed",
          );
  }
}
