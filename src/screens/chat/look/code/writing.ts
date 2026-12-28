/** The streamer's own code while it is being written, which only reaches OBS once they say so. */
import { useMemo, useRef, useState, type RefObject } from "react";
import type { AlertKind } from "../../../../lib/types";
import {
  allFit,
  TABS_OF,
  turnedOff,
  type Tab,
} from "../../../../overlay/code/edit";
import type { Problem } from "../../../../overlay/code/protocol";
import type { Surface } from "../../../../overlay/look";
import type {
  CodeKey,
  CodePage,
  CodeUse,
  OverlayCode,
  OwnCode,
} from "../../../../overlay/saved";
import type { Patch } from "../history";
import type { Report } from "../OverlayPreview";
import type { CodeEditorHandle, Places } from "./CodeEditor";
import { isDirty, merged, settled, useDrafts } from "./drafts";
import { withProblem } from "./problems";

export interface Writing {
  /** Every code as it is written so far, which is what the preview runs. */
  codes: OverlayCode;
  /** The one being written: of the overlay, or of one kind of alert. */
  key: CodeKey;
  now: OwnCode;
  edit(change: (now: OwnCode) => OwnCode): void;
  /** What the page had before the streamer tried a ready one. */
  mine: CodePage | undefined;
  /** Swaps the whole page, with the one to come back to. */
  swap(page: CodePage | undefined, mine?: CodePage): void;
  /** How the code is used; null while Corneta draws by itself. */
  use: CodeUse | null;
  tab: Tab;
  openTab(tab: Tab): void;
  /** The editor also takes the place of the panel. */
  wide: boolean;
  setWide(wide: boolean): void;
  editor: RefObject<CodeEditorHandle | null>;
  places: Places;
  report: Report;
  problems: readonly Problem[];
  /** Whether OBS still has something else, on this overlay and on any. */
  dirty: boolean;
  anyDirty: boolean;
  /** False when it is too large to be saved. Without an overlay, all of them go. */
  apply(surface?: Surface): boolean;
  discard(surface?: Surface): void;
  /** Has Corneta draw an overlay again, with what was written kept for another day. */
  takeOff(surface: Surface): Patch;
}

const isUse = (use: OwnCode["use"]): use is CodeUse => !!use && use !== "none";

export function useWriting({
  saved,
  surface,
  kind,
  save,
}: {
  saved: OverlayCode;
  surface: Surface;
  kind: AlertKind | null;
  save: (patch: Patch) => void;
}): Writing {
  const { all, drafts, setDrafts } = useDrafts(saved);
  const [mine, setMine] = useState<Partial<Record<CodeKey, CodePage>>>({});
  const [wanted, openTab] = useState<Tab>("html");
  const [wide, setWide] = useState(false);
  const [problems, setProblems] = useState<readonly Problem[]>([]);
  const [places] = useState<Places>(() => new Map());
  const editor = useRef<CodeEditorHandle>(null);
  const report = useMemo(
    (): Report => ({
      onStart: () => setProblems([]),
      onProblem: (problem) =>
        setProblems((before) => withProblem(before, problem)),
    }),
    [],
  );
  const key: CodeKey =
    surface === "alerts" && kind ? `alerts.${kind}` : surface;
  const now = all[key] ?? {};
  const use = isUse(now.use) ? now.use : null;
  const tabs = use ? TABS_OF[use] : [];
  const edit: Writing["edit"] = (change) =>
    setDrafts((drafts) => ({
      ...drafts,
      [key]: change(drafts[key] ?? saved[key] ?? {}),
    }));
  return {
    codes: all,
    key,
    now,
    edit,
    mine: mine[key],
    swap(page, before) {
      setMine({ ...mine, [key]: before });
      edit((code) => ({ ...code, use: "html", html: page }));
    },
    use,
    tab: tabs.includes(wanted) ? wanted : (tabs[0] ?? "html"),
    openTab,
    wide,
    setWide,
    editor,
    places,
    report,
    problems,
    dirty: isDirty(saved, drafts, surface),
    anyDirty: isDirty(saved, drafts),
    apply(only) {
      const next = merged(saved, drafts, only);
      if (!allFit(next)) return false;
      save({ overlayCode: next });
      setDrafts(settled(drafts, only));
      return true;
    },
    discard: (only) => setDrafts(settled(drafts, only)),
    takeOff(only) {
      const next = merged(saved, drafts, only);
      setDrafts(settled(drafts, only));
      return { overlayCode: turnedOff(allFit(next) ? next : saved, only) };
    },
  };
}
