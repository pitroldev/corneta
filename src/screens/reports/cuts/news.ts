import { IS_MAC } from "../../../lib/api/runtime";
import { fileName } from "../../../lib/export/cuts";
import type { Fmt, I18n } from "../../../lib/i18n";
import type { CutsSaved } from "./saving";

export interface CutNews {
  tone: "ok" | "warn" | "bad";
  title: string;
  text: string;
  /** There is something to look at in the folder. */
  opens: boolean;
}

const MB = 1024 ** 2;
const sizeText = (bytes: number, fmt: Fmt) =>
  bytes >= 1024 * MB
    ? `${fmt.dec(bytes / (1024 * MB), 1)}\u00a0GB`
    : `${fmt.num(Math.ceil(bytes / MB))}\u00a0MB`;

/** What the person calls the folder; empty is the system's folder of videos. */
export const folderName = (dir: string, t: I18n["t"]) =>
  dir
    ? fileName(dir.replace(/[\\/]+$/, "")) || dir
    : t(IS_MAC ? "cut.folder.movies" : "cut.folder.videos");

/** What came out of saving, in a line; null when it was called off before anything did. */
export function savedNews(
  {
    saved,
    failures,
    cancelled,
    missingBytes,
  }: Omit<CutsSaved, "dir" | "found">,
  folder: string,
  { t, tp, fmt }: Pick<I18n, "t" | "tp" | "fmt">,
): CutNews | null {
  const opens = saved.length > 0;
  const files = opens ? tp("cut.saved", saved.length, { folder }) : "";
  if (missingBytes)
    return {
      tone: "bad",
      title: t("cut.space"),
      text: [t("cut.space.hint", { size: sizeText(missingBytes, fmt) }), files]
        .filter(Boolean)
        .join(" "),
      opens,
    };
  if (!opens)
    return failures.length
      ? {
          tone: "bad",
          title: t("cut.failed"),
          text: failures.length === 1 ? failures[0].reason : "",
          opens,
        }
      : null;
  // A tenth of a second is within what anyone sees.
  const early = saved.filter(({ earlyMs }) => earlyMs >= 100);
  const seconds = fmt.dec(
    Math.max(0, ...early.map(({ earlyMs }) => earlyMs)) / 1000,
    1,
  );
  const [one, some] = early.every(({ hdr }) => hdr)
    ? (["cut.saved.earlyHdr", "cut.saved.earlySomeHdr"] as const)
    : (["cut.saved.early", "cut.saved.earlySome"] as const);
  const renamed = saved.some(
    ({ slug, path }) => fileName(path) !== `${slug}.mp4`,
  );
  const alone = saved.length === 1 && !failures.length;
  return {
    tone: failures.length ? "warn" : "ok",
    title: files,
    text: [
      failures.length > 0 && tp("cut.failed.some", failures.length),
      cancelled && t("cut.cancelled"),
      // Its name already tells that the one it had was taken.
      alone ? `${fileName(saved[0].path)}.` : renamed && t("cut.saved.renamed"),
      early.length > 0 && t(alone ? one : some, { s: seconds }),
    ]
      .filter(Boolean)
      .join(" "),
    opens,
  };
}
