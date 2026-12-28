import * as RTabs from "@radix-ui/react-tabs";
import {
  Dices,
  Redo2,
  RotateCcw,
  Search,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { Modal } from "../../../components/Modal";
import { Button, Input, Toggle } from "../../../components/ui";
import { I18nProvider, useI18n, useT } from "../../../lib/i18n";
import {
  changeLook,
  dropDraft,
  putOnAir,
  useLook,
  useLookDraft,
} from "../../../lib/lookDraft";
import { toast } from "../../../lib/toast";
import type { AlertKind, AppSettings } from "../../../lib/types";
import { useConfirm } from "../../../lib/useConfirm";
import { useCompactWindow } from "../../../lib/useMediaQuery";
import { cn } from "../../../lib/utils";
import { codedWhole } from "../../../overlay/code/edit";
import { usesCode } from "../../../overlay/code/options";
import {
  change,
  follows,
  ownLook,
  reset,
  setFollowing,
  undress,
  wear,
} from "../../../overlay/edit";
import { loadFonts } from "../../../overlay/fonts";
import { isEmptyLook, SURFACES, type Surface } from "../../../overlay/look";
import type { Theme } from "../../../overlay/presets";
import type { Replay } from "../../../overlay/preview";
import { wornLook } from "../../../overlay/settings";
import { surprise } from "../../../overlay/surprise";
import { AirLine } from "../../overlays/AirLine";
import { lookNotice } from "../../overlays/lookNotice";
import { CodeActions } from "./code/CodeSection";
import { useWriting } from "./code/writing";
import { ChangedMark, Chip } from "./controls";
import { FontPicker } from "./FontPicker";
import { NOTHING, record, redo, stepOf, undo, type Patch } from "./history";
import type { PreviewHandle } from "./OverlayPreview";
import { SECTIONS, type PartId, type SectionId } from "./parts";
import { SearchResults } from "./Search";
import {
  hasWork,
  SECTION_ICONS,
  SectionActions,
  SectionBody,
} from "./Sections";
import { Stage } from "./Stage";
import { KindStyles, StyleActions, StylesSection } from "./Styles";
import {
  StudioContext,
  useStudio,
  type KindPart,
  type Page,
  type Studio,
} from "./studio";

export interface OverlayStudioProps {
  surface: Surface;
  section?: SectionId;
  onClose: () => void;
}

/** The editor of how the overlays look, which brings its own texts. */
export default function OverlayStudio(props: OverlayStudioProps) {
  const { locale } = useI18n();
  return (
    <I18nProvider language={locale} scope="look">
      <Editor {...props} />
    </I18nProvider>
  );
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest("input, textarea");

const setSettings = (patch: Patch) => changeLook(patch, "editor");

function Editor({
  surface: first,
  section: opened = "styles",
  onClose,
}: OverlayStudioProps) {
  const t = useT();
  const { saved, settings, live, waiting: draft, holding } = useLook();
  const slim = useCompactWindow();
  const [surface, setSurface] = useState(first);
  const [wanted, setWanted] = useState<SectionId>(opened);
  const [page, setPage] = useState<Page | null>(null);
  const [kind, setKind] = useState<AlertKind | null>(null);
  const [big, setBig] = useState(false);
  const [kindPart, openKindPart] = useState<KindPart | null>("words");
  const [parts, setParts] = useState<Partial<Record<SectionId, PartId | null>>>(
    {},
  );
  const [typed, setTyped] = useState("");
  const [keep, setKeep] = useState(false);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [past, setPast] = useState(NOTHING);
  const [sketched, sketch] = useState<Patch | null>(null);
  const [leaving, setLeaving] = useState(false);
  /** What was on the screen when the streamer tried to leave with it waiting. */
  const [asked, ask] = useState<AppSettings | null>(null);
  const preview = useRef<PreviewHandle>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(loadFonts, []);

  const searching = typed.trim() !== "";
  // What was just changed reaches the preview once React is done with this event.
  const play = useCallback(
    (options?: Replay) =>
      void setTimeout(() => preview.current?.replay(options)),
    [],
  );

  const save = (patch: Patch, group?: string) => {
    sketch(null);
    const step = stepOf(settings, patch, group, Date.now());
    if (JSON.stringify(step.before) === JSON.stringify(patch)) return;
    setPast((past) => record(past, step));
    setSettings(patch);
  };
  const writing = useWriting({
    saved: settings.overlayCode,
    surface,
    kind,
    save,
  });
  const { codes } = writing;
  const written = useMemo(
    () => ({ ...settings, overlayCode: codes }),
    [settings, codes],
  );
  const shown = useMemo(
    () => ({ ...written, ...sketched }),
    [written, sketched],
  );
  const waiting = holding && (draft !== null || writing.anyDirty);
  // Going on with the changes is an answer too.
  const closing = waiting && asked === written;
  const look = wornLook(written, surface);
  const whole = codedWhole(codes, surface);
  const sections = whole
    ? SECTIONS[surface].filter((id) =>
        hasWork(id, { look, surface, settings: written }),
      )
    : SECTIONS[surface];
  const section = sections.includes(wanted)
    ? wanted
    : whole
      ? "code"
      : "styles";
  const coding = section === "code" && !searching && !!writing.use;
  const wide = coding && writing.wide;
  const travel = (move: typeof undo) => {
    const found = move(past);
    if (!found) return;
    sketch(null);
    setPast(found[0]);
    setSettings(found[1]);
  };
  /** Back from a page of its own, the keyboard goes on from the button that opened it. */
  const goBackTo = (opener: string | null) =>
    void setTimeout(() =>
      panel.current
        ?.querySelector<HTMLElement>(`[data-opens="${opener}"]`)
        ?.focus(),
    );
  const openSection = (next: SectionId) => {
    setWanted(next);
    setPage(null);
    setKind(null);
    setBig(false);
    setTyped("");
  };
  const closePage = () => {
    setPage(null);
    goBackTo(page);
  };
  const editKind = (next: AlertKind | null) => {
    setKind(next);
    setBig(false);
    if (next) play({ kind: next, big: false, quiet: true });
    else goBackTo(kind);
  };
  /** One step back from wherever the panel is; false when it is at its first page. */
  const goBack = () => {
    const writer = document.activeElement;
    if (closing) ask(null);
    else if (writer instanceof HTMLTextAreaElement)
      // Tab writes in there, so this is the way out for who only has a keyboard.
      writer
        .closest("[data-desk]")
        ?.querySelector<HTMLElement>('[data-state="active"]')
        ?.focus();
    else if (typed) setTyped("");
    else if (page) closePage();
    else if (kind && section === "alerts") editKind(null);
    else return false;
    return true;
  };
  const close = () => {
    if (waiting) ask(written);
    else if (writing.anyDirty) setLeaving(true);
    else onClose();
  };
  // Code only waits by itself where the rest goes to OBS at once.
  const onAir = holding || (live && !writing.anyDirty);
  const brief = slim && onAir;
  /** False when the code that goes along is too large to be saved. */
  const put = () => {
    if (writing.anyDirty && !writing.apply()) {
      toast.error(t("look.code.problem.large"));
      return false;
    }
    lookNotice(
      t(live ? "overlays.air.done" : "overlays.air.done.off"),
      t("core.undo"),
      putOnAir(),
    );
    return true;
  };
  const leave = () => {
    // The code goes along, so that undoing it brings that back too.
    if (writing.anyDirty && !writing.apply()) writing.discard();
    const { draft } = useLookDraft.getState();
    if (!draft) return;
    const at = Date.now();
    const { before: after } = stepOf(saved, draft, undefined, at);
    const step = { before: draft, after, at };
    setPast((past) => record(past, step));
    const back = dropDraft();
    lookNotice(t("overlays.air.left"), t("core.undo"), () => {
      back();
      setPast((past) =>
        past.done[past.done.length - 1] === step ? undo(past)![0] : past,
      );
    });
  };
  const studio: Studio = {
    surface,
    settings: written,
    writing,
    air: holding ? { saved, waiting } : null,
    coding,
    look,
    own: ownLook(settings, surface),
    save,
    sketch,
    set: (look, group) => save(change(settings, surface, look), group),
    sketchLook: (look) => sketch(look && change(settings, surface, look)),
    reset: (keys) => save(reset(settings, surface, keys)),
    play,
    leave: () => void setTimeout(() => preview.current?.exit()),
    openPage: setPage,
    kind,
    editKind,
    big,
    editBig(next) {
      setBig(next);
      if (kind) play({ kind, big: next, quiet: true });
    },
    kindPart,
    openKindPart,
    openPart: (section) => parts[section],
    togglePart: (section, part) => setParts({ ...parts, [section]: part }),
    goTo(section, part) {
      openSection(section);
      setParts({ ...parts, [section]: part });
    },
    goToKind(kind) {
      openSection("alerts");
      editKind(kind);
    },
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        // The window would offer to save itself as a page.
        e.preventDefault();
        if (writing.dirty && !writing.apply(surface))
          toast.error(t("look.code.problem.large"));
        return;
      }
      if (typing(e.target)) return;
      const move =
        key === "y" || (key === "z" && e.shiftKey)
          ? redo
          : key === "z"
            ? undo
            : null;
      if (!move) return;
      e.preventDefault();
      travel(move);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <StudioContext value={studio}>
      <Modal
        title={t("chat.look.title")}
        onClose={close}
        onEscape={goBack}
        className="max-w-[1320px] rounded-xl bg-surface pop"
      >
        <div className="flex h-(--dialog-room) flex-col">
          <header className="flex items-center gap-3 border-b-2 border-border-soft py-2.5 pl-4 pr-2.5">
            {/* A narrow window needs the room for what is typed in the search. */}
            <h3 className="text-xl max-[900px]:hidden">
              {t("chat.look.title")}
            </h3>
            <div className="flex shrink-0 gap-1.5">
              {SURFACES.map((id) => (
                <Chip
                  key={id}
                  on={surface === id}
                  onClick={() => {
                    setSurface(id);
                    setPage(null);
                    setKind(null);
                    setBig(false);
                  }}
                >
                  {t(`chat.overlay.block.${id}`)}
                </Chip>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 justify-end">
              <span className="relative w-full max-w-72">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={t("look.search")}
                  aria-label={t("look.search")}
                  className="h-9 pl-9"
                />
              </span>
            </div>
            <div className="flex">
              {(
                [
                  ["undo", Undo2, undo, past.done],
                  ["redo", Redo2, redo, past.undone],
                ] as const
              ).map(([id, Icon, move, steps]) => (
                <Button
                  key={id}
                  variant="ghost"
                  size="sm"
                  title={t(`look.${id}`)}
                  disabled={!steps.length}
                  onClick={() => travel(move)}
                >
                  <Icon className="size-4" aria-hidden />
                </Button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                aria-label={t("look.close")}
                onClick={close}
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          </header>
          <div
            className={cn(
              "grid min-h-0 flex-1",
              wide
                ? "grid-cols-[minmax(0,1fr)]"
                : "grid-cols-[minmax(0,1fr)_29rem]",
            )}
          >
            <Stage preview={preview} settings={shown} />
            <div
              className={cn(
                "flex min-h-0 flex-col border-l-2 border-border-soft",
                wide && "hidden",
              )}
            >
              {surface !== "chat" && !whole && <Following surface={surface} />}
              <RTabs.Root
                orientation="vertical"
                value={section}
                onValueChange={(next) => openSection(next as SectionId)}
                className="flex min-h-0 flex-1"
              >
                <RTabs.List className="flex w-36 shrink-0 flex-col gap-0.5 overflow-y-auto border-r-2 border-border-soft p-2">
                  {sections.map((id) => {
                    const Icon = SECTION_ICONS[id];
                    return (
                      <RTabs.Trigger
                        key={id}
                        value={id}
                        // The one that is open is not selected again, and may be behind a search.
                        onClick={() => id === section && openSection(id)}
                        className={cn(
                          "flex min-h-[33px] shrink-0 items-center gap-2 rounded-md px-2.5 text-left font-display text-sm font-bold leading-tight transition-colors",
                          "text-ink-muted hover:bg-surface-2 hover:text-ink",
                          "data-[state=active]:bg-brass data-[state=active]:text-brass-ink",
                        )}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden />
                        {t(`look.section.${id}`)}
                        {id === "code" && writing.dirty && id !== section && (
                          <ChangedMark label={t("look.code.waiting")} />
                        )}
                      </RTabs.Trigger>
                    );
                  })}
                </RTabs.List>
                <RTabs.Content
                  value={section}
                  tabIndex={-1}
                  className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
                >
                  <div
                    key={
                      searching
                        ? "search"
                        : `${surface}-${section}-${page}-${section === "alerts" && kind}`
                    }
                    ref={panel}
                    className="min-h-0 flex-1 overflow-y-auto p-4"
                  >
                    {searching ? (
                      <SearchResults typed={typed} />
                    ) : page === "styles" ? (
                      <KindStyles onBack={closePage} />
                    ) : page ? (
                      <FontPicker id={page} onBack={closePage} />
                    ) : section === "styles" ? (
                      <StylesSection
                        keep={keep}
                        onKeep={setKeep}
                        theme={theme}
                        onTheme={setTheme}
                      />
                    ) : (
                      <SectionBody section={section} />
                    )}
                  </div>
                  {!searching &&
                    !page &&
                    (section === "styles" ? (
                      <StyleActions />
                    ) : section === "code" ? (
                      <CodeActions className="border-t-2 border-border-soft px-4 py-3" />
                    ) : (
                      <SectionActions section={section} />
                    ))}
                </RTabs.Content>
              </RTabs.Root>
            </div>
          </div>
          <footer
            className={cn(
              "flex items-center gap-2 border-t-2 border-border-soft px-4",
              brief ? "py-1.5" : "py-2.5",
              // As tall as its largest buttons, so that nothing moves when they appear.
              onAir && (slim ? "min-h-13.5" : "min-h-15.5"),
            )}
          >
            {!closing && (
              <>
                <FooterButton
                  icon={Dices}
                  label={t("look.surprise")}
                  brief={brief}
                  variant="outline"
                  disabled={whole}
                  onClick={() => {
                    save(
                      wear(settings, surface, surprise(), { keepApart: true }),
                    );
                    play({ quiet: true });
                  }}
                />
                <StartOver brief={brief} />
              </>
            )}
            {onAir ? (
              <AirLine
                live={live}
                waiting={waiting}
                closing={closing}
                onLeave={() => {
                  leave();
                  if (closing) onClose();
                }}
                onPut={() => {
                  if (put() && closing) onClose();
                }}
              />
            ) : (
              <p
                className={cn(
                  "min-w-0 flex-1 text-right text-xs",
                  writing.anyDirty ? "font-bold text-warn" : "text-ink-muted",
                )}
              >
                {t(writing.anyDirty ? "look.code.waiting" : "look.live")}
              </p>
            )}
            {!waiting && (
              <Button size="sm" variant="primary" onClick={close}>
                {t("look.done")}
              </Button>
            )}
          </footer>
        </div>
      </Modal>
      {leaving && (
        <Leaving
          onStay={() => setLeaving(false)}
          onDrop={onClose}
          onApply={() => {
            if (writing.apply()) return onClose();
            toast.error(t("look.code.problem.large"));
            setLeaving(false);
          }}
        />
      )}
    </StudioContext>
  );
}

/** Asks what to do with code that never reached OBS. */
function Leaving({
  onStay,
  onDrop,
  onApply,
}: {
  onStay: () => void;
  onDrop: () => void;
  onApply: () => void;
}) {
  const t = useT();
  return (
    <Modal
      title={t("look.code.waiting")}
      onClose={onStay}
      className="max-w-sm rounded-xl bg-surface pop"
    >
      <div className="flex flex-col gap-2.5 p-5">
        <h3 className="mb-1.5 text-lg">{t("look.code.waiting")}</h3>
        <Button variant="primary" onClick={onApply}>
          {t("look.code.leave.apply")}
        </Button>
        <Button onClick={onStay}>{t("look.code.leave.stay")}</Button>
        <Button variant="ghost" onClick={onDrop}>
          {t("look.code.leave.drop")}
        </Button>
      </div>
    </Modal>
  );
}

/** Only its icon where the line about the live needs the room. */
function FooterButton({
  icon: Icon,
  label,
  brief,
  ...rest
}: Omit<ComponentProps<typeof Button>, "children" | "title" | "size"> & {
  icon: LucideIcon;
  label: string;
  brief: boolean;
}) {
  if (brief)
    return (
      <Button size="sm" title={label} {...rest}>
        <Icon className="size-4" aria-hidden />
      </Button>
    );
  return (
    <Button size="sm" {...rest}>
      <Icon className="size-4" aria-hidden />
      {label}
    </Button>
  );
}

function StartOver({ brief }: { brief: boolean }) {
  const t = useT();
  const { surface, settings, own, save, writing } = useStudio();
  const step = useConfirm(3000, { resetKey: surface });
  const plain =
    !usesCode(settings.overlayCode, surface) &&
    isEmptyLook(own) &&
    (surface === "chat" || follows(settings, surface));
  return (
    <FooterButton
      icon={RotateCcw}
      label={t(step.armed ? "look.reset.sure" : "look.reset.all")}
      brief={brief && !step.armed}
      variant={step.armed ? "danger" : "ghost"}
      disabled={plain}
      onClick={() => {
        if (step.confirm())
          save({ ...undress(settings, surface), ...writing.takeOff(surface) });
      }}
    />
  );
}

function Following({ surface }: { surface: Exclude<Surface, "chat"> }) {
  const t = useT();
  const { settings, save } = useStudio();
  const on = follows(settings, surface);
  return (
    <div className="flex items-center gap-3 border-b-2 border-border-soft px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{t("look.follow")}</span>
        <span className="block text-xs text-ink-muted">
          {t(on ? "look.follow.on" : "look.follow.off")}
        </span>
      </div>
      <Toggle
        checked={on}
        onChange={(next) => save(setFollowing(settings, [surface], next))}
        label={t("look.follow")}
      />
    </div>
  );
}
