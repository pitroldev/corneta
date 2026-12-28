import { create } from "zustand";
import { openExternal } from "./utils";

export const PROJECT_URL = "https://github.com/pitroldev/corneta";
/** The issue form whose fields `what` and `details` the address below fills in. */
const FORM_URL = `${PROJECT_URL}/issues/new?template=app.yml`;
/** `open_external` refuses a longer address. */
const MAX_URL = 2_048;
const MAX_TITLE = 70;

/** The first line of what was written, cut at a word when it is long. */
export function issueTitle(what: string): string {
  const [line] = what.trim().split(/\r?\n/, 1);
  const letters = [...line];
  if (letters.length <= MAX_TITLE) return line;
  const start = letters.slice(0, MAX_TITLE).join("");
  return `${start.replace(/\s+\S*$/, "")}…`;
}

/** The form already filled in, or null when all of it does not fit in an address. */
export function issueUrl(what: string, details: string): string | null {
  const url = new URL(FORM_URL);
  url.searchParams.set("title", issueTitle(what));
  url.searchParams.set("what", what.trim());
  url.searchParams.set("details", details);
  return url.href.length <= MAX_URL ? url.href : null;
}

/** The same two parts as one message, to paste anywhere. */
export const issueText = (what: string, details: string): string =>
  `${what.trim()}\n\n\`\`\`text\n${details}\n\`\`\`\n`;

interface TellUs {
  open: boolean;
  /** Kept while the app runs, so changing screens or giving up loses nothing. */
  what: string;
  /** How GitHub was opened with it: filled in, or empty with the text copied. */
  sent: "filled" | "copied" | null;
}

export const useTellUs = create<TellUs>(() => ({
  open: false,
  what: "",
  sent: null,
}));

/** Rejects when the text is too long for an address and could not be copied either. */
export async function continueOnGitHub(details: string): Promise<void> {
  const { what } = useTellUs.getState();
  const filled = issueUrl(what, details);
  if (!filled) await navigator.clipboard.writeText(issueText(what, details));
  await openExternal(filled ?? FORM_URL);
  useTellUs.setState({ sent: filled ? "filled" : "copied" });
}
