import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { MoreHorizontal, Pause, Play, X } from "lucide-react";
import { Modal } from "../../components/Modal";
import { MenuItem, MenuNote, Popup } from "../../components/Popup";
import { Tooltip } from "../../components/Tooltip";
import { Button, IconButton } from "../../components/ui";
import { api } from "../../lib/api";
import {
  CUT_WINDOWS,
  cutBytes,
  cutLength,
  cutNotice,
  cutSlices,
  cutSlug,
  cutsWith,
  jumpsInside,
  limits,
  planCuts,
  resizeCut,
  sameNotice,
  slicesLength,
  suggestedCuts,
  takesAll,
  worstNotice,
  type Cut,
  type WorstNotice,
} from "../../lib/export/cuts";
import type { Moment } from "../../lib/export/moments";
import { I18nProvider, useI18n } from "../../lib/i18n";
import type { ReplayIndex } from "../../lib/replay";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";
import { chooseForCuts, useCutChoices } from "./cuts/choices";
import { CutLine } from "./cuts/CutLine";
import { CutRow, type RowState } from "./cuts/CutRow";
import { CutStage } from "./cuts/CutStage";
import { folderName, savedNews, type CutNews } from "./cuts/news";
import { SaveCuts, ShapeChoice } from "./cuts/SaveCuts";
import { saveCuts, useSaving } from "./cuts/saving";
import { lookAt, NOTICE, tellAbove, useOnAir } from "./cuts/shared";
import { Strip } from "./cuts/Strip";
import { useCutVideo } from "./cuts/useCutVideo";
import { useFramings } from "./cuts/useFramings";
import { useHdrFiles } from "./cuts/useHdrFiles";
import { usePictures } from "./cuts/usePictures";

interface CutsProps {
  moments: readonly Moment[];
  replayIndex: ReplayIndex;
  /** The name of the live. */
  title?: string;
  /** Which ones start marked: all of them, or the ones worth it when nobody chose. */
  start?: "all" | "suggested";
  onClose: () => void;
}

/** Several cuts at once, each with its own stretch and framing. It opens over any screen. */
export function BatchClipsModal(props: CutsProps) {
  const { locale } = useI18n();
  return (
    <I18nProvider language={locale} scope="reports">
      <Cuts {...props} />
    </I18nProvider>
  );
}

function Cuts({
  moments,
  replayIndex: replay,
  title,
  start = "all",
  onClose,
}: CutsProps) {
  const { t } = useI18n();
  const [cuts, setCuts] = useState(() => planCuts(moments, replay));
  const [saving, setSaving] = useState(false);
  return (
    <Modal
      title={t("cut.several")}
      onClose={onClose}
      lockOutside={saving}
      className="max-w-[1000px] rounded-xl bg-surface pop"
    >
      {cuts.length ? (
        <Editor
          cuts={cuts}
          setCuts={setCuts}
          replay={replay}
          title={title}
          start={start}
          saving={saving}
          setSaving={setSaving}
          onClose={onClose}
        />
      ) : (
        <div className="flex items-start gap-4 p-6">
          <p className="flex-1 text-ink-muted">{t("reports.moments.none")}</p>
          <CloseButton onClose={onClose} />
        </div>
      )}
    </Modal>
  );
}

function CloseButton({
  onClose,
  disabled = false,
}: {
  onClose: () => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <IconButton
      label={t("cut.several.close")}
      disabled={disabled}
      className="-mr-2"
      onClick={onClose}
    >
      <X className="size-5" />
    </IconButton>
  );
}

function Editor({
  cuts,
  setCuts,
  replay,
  title,
  start,
  saving,
  setSaving,
  onClose,
}: {
  cuts: Cut[];
  setCuts: (change: (cuts: Cut[]) => Cut[]) => void;
  replay: ReplayIndex;
  title?: string;
  start: "all" | "suggested";
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { t, tp, fmt } = i18n;
  const onAir = useOnAir();
  const [marked, setMarked] = useState<ReadonlySet<string>>(() =>
    start === "all" ? new Set(cuts.map(({ id }) => id)) : suggestedCuts(cuts),
  );
  const [picked, setPicked] = useState(
    () => cuts.find(({ id }) => marked.has(id))?.id ?? cuts[0].id,
  );
  const cut = cuts.find(({ id }) => id === picked)!;
  const [at, setAt] = useState(cut.flags[0]);
  const video = useCutVideo(replay, at);
  const look = (ms: number, mark = false) => {
    setAt(ms);
    video.show(ms, mark);
  };
  const pictures = usePictures();
  const framings = useFramings(pictures);
  const { playing, state, size } = video;
  useEffect(
    () => (playing ? pictures?.hold() : undefined),
    [pictures, playing],
  );

  const { upright: wanted, dir } = useCutChoices();
  const turnable = size.width > size.height;
  const [upright, setUpright] = useState(wanted && !onAir);
  const standing = upright && turnable;
  const [copied, setCopied] = useState(false);
  const slices = useMemo(() => cutSlices(replay, cut), [replay, cut]);
  const undecided =
    standing &&
    !saving &&
    state === "ready" &&
    framings.decided(picked) === undefined &&
    framings.searching === null;
  const { find } = framings;
  useEffect(() => {
    if (undecided) void find(picked, slices);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- The camera does not move with the ends.
  }, [undecided, find, picked]);

  const [rows, setRows] = useState<Readonly<Record<string, RowState>>>({});
  const [news, setNews] = useState<CutNews | null>(null);
  // What came out is told over what the next ones risk, which a live changes.
  const [wasOnAir, setWasOnAir] = useState(onAir);
  if (wasOnAir !== onAir) {
    setWasOnAir(onAir);
    setNews(null);
  }
  const job = useSaving((s) => s.job);

  const nameOf = (one: Cut) => one.label || t("cut.unnamed");
  /** What was saved, or failed to, was the cut as it was before. */
  const change = (next: (cut: Cut) => Cut, only?: string) => {
    const touched = ({ id }: Cut) => only === undefined || id === only;
    setCuts((all) => all.map((one) => (touched(one) ? next(one) : one)));
    setRows((all) => {
      if (only === undefined) return {};
      const { [only]: _, ...rest } = all;
      return rest;
    });
    setNews(null);
  };
  const pick = (id: string) => {
    if (id === picked) return;
    const next = cuts.find((one) => one.id === id)!;
    framings.stop();
    setPicked(id);
    look(next.flags[0]);
  };
  const mark = (ids: ReadonlySet<string>) => {
    setMarked(ids);
    setNews(null);
  };
  const list = useRef<HTMLUListElement>(null);
  // The first one marked may be far down a long list.
  useEffect(() => {
    rowIn(list.current, picked)?.scrollIntoView({ block: "nearest" });
  }, [picked]);
  // Why a cut failed is told on its row, which may be out of sight.
  useEffect(() => {
    if (news)
      list.current
        ?.querySelector("[data-failed]")
        ?.scrollIntoView({ block: "nearest" });
  }, [news]);
  const walk = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = cuts[cuts.indexOf(cut) + step];
    if (!next) return;
    pick(next.id);
    rowIn(list.current, next.id)?.focus();
  };

  const chosen = cuts.filter(({ id }) => marked.has(id));
  const chosenSlices = useMemo(
    () => chosen.map((one) => cutSlices(replay, one)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `chosen` is made of these.
    [cuts, marked, replay],
  );
  const everything = chosenSlices.flat();
  const isHdr = useHdrFiles(standing || onAir ? [] : everything);
  // Encoding again is not on the table for any of them.
  const onlyCopied = chosen.length > 0 && chosenSlices.every(isHdr);
  // What is about to be saved is every marked one, whichever is open.
  const [atRisk, itsSlices] = chosen.length
    ? [chosen, chosenSlices]
    : [[cut], [slices]];
  const worst = worstNotice(
    atRisk.map((one, index) =>
      cutNotice({
        slices: itsSlices[index],
        upright: standing,
        turnable,
        onAir,
        hdr: isHdr(itsSlices[index]),
        copied,
        whole: takesAll(replay, one),
        jumps: jumpsInside(replay, one),
      }),
    ),
  );
  const latest = useRef(worst);
  useEffect(() => {
    latest.current = worst;
  });
  const folder = folderName(dir, t);

  const save = async (wantedCuts: readonly Cut[]) => {
    video.stop();
    framings.stop();
    setNews(null);
    setSaving(true);
    const clips = wantedCuts.map((one) => ({
      // Its place in the list, so the ones saved later still fall in order.
      slug: cutSlug(one, t("cut.file"), cuts.indexOf(one) + 1),
      slices: cutSlices(replay, one),
      ...(standing && { reframe: framings.decided(one.id) }),
    }));
    const idOf = new Map(
      clips.map(({ slug }, index) => [slug, wantedCuts[index].id]),
    );
    const tell = (told: CutNews | null) => {
      // The next ones may risk what these did not, when a live began meanwhile.
      const unread = latest.current && !sameNotice(latest.current, worst);
      if (!unread) setNews(told);
      else if (told) tellAbove(told, t);
    };
    const again = new Set(idOf.values());
    setRows((all) =>
      Object.fromEntries(Object.entries(all).filter(([id]) => !again.has(id))),
    );
    try {
      const result = await saveCuts(
        dir,
        clips,
        standing ? "vertical" : copied ? "copy" : "exact",
      );
      const outcome: Record<string, RowState> = {};
      for (const { slug } of result.saved)
        outcome[idOf.get(slug)!] = { saved: true };
      for (const { slug, reason } of result.failures)
        outcome[idOf.get(slug)!] = { saved: false, reason };
      for (const [slug, found] of Object.entries(result.found))
        framings.learn(idOf.get(slug)!, { found });
      setRows((all) => ({ ...all, ...outcome }));
      // What is left marked is what is left to save.
      setMarked((all) => new Set([...all].filter((id) => !outcome[id]?.saved)));
      tell(savedNews(result, folder, i18n));
    } catch (reason) {
      tell({
        tone: "bad",
        title: t("cut.failed"),
        text: errMsg(reason),
        opens: false,
      });
    } finally {
      setSaving(false);
    }
  };
  const failed = cuts.filter(({ id }) => rows[id] && !rows[id].saved);

  const changeFolder = async () => {
    try {
      const next = await api.recordPickDir();
      if (next) chooseForCuts({ dir: next });
    } catch (reason) {
      toast.error(errMsg(reason));
    }
  };

  const say = ({ notice, about }: WorstNotice) => {
    const [first] = about;
    const name = nameOf(atRisk[first]);
    if (notice === "parts")
      return t("cut.notice.partsOf", {
        name,
        n: itsSlices[first].length,
        max: limits.maxParts,
      });
    if (notice === "hdr" || notice === "long" || notice === "jump")
      return tp(`cut.notice.${notice}Some`, about.length, { name });
    return t(NOTICE[notice]);
  };
  const elsewhere = job !== null && !saving;
  const said = elsewhere ? t("cut.saving.other") : worst && say(worst);
  // Of several cuts, the line says how many it is about, and their rows say which.
  const some =
    !news && !elsewhere && worst && worst.about.length < atRisk.length;
  const warnings = new Map(
    some
      ? worst.about.map((index) => [
          atRisk[index].id,
          say({ ...worst, about: [index] }),
        ])
      : [],
  );
  return (
    <div className="flex h-(--dialog-room) max-h-[685px] min-h-[450px] flex-col">
      <div className="flex items-start gap-1 px-6 pt-5 pb-4">
        <div className="mr-3 min-w-0 flex-1">
          <h3 className="text-[26px] leading-tight">{t("cut.several")}</h3>
          {title && (
            <p className="mt-1 truncate text-sm text-ink-muted">{title}</p>
          )}
        </div>
        <Popup
          menu
          label={t("cut.more")}
          className="w-72"
          trigger={(props) => (
            <IconButton label={t("cut.more")} disabled={saving} {...props}>
              <MoreHorizontal className="size-5" />
            </IconButton>
          )}
        >
          <MenuItem
            onClick={() => mark(new Set(cuts.map(({ id }) => id)))}
            disabled={marked.size === cuts.length}
          >
            {t("cut.several.all")}
          </MenuItem>
          <MenuItem onClick={() => mark(new Set())} disabled={!marked.size}>
            {t("cut.several.none")}
          </MenuItem>
          {(["marker", "chat"] as const).map((kind) => {
            const some = cutsWith(cuts, kind);
            return (
              some.size > 0 &&
              some.size < cuts.length && (
                <MenuItem key={kind} onClick={() => mark(some)}>
                  {t(
                    kind === "chat" ? "cut.several.chat" : "cut.several.marked",
                  )}
                </MenuItem>
              )
            );
          })}
          <p className="mt-1 border-t border-border-soft px-3 pt-2.5 pb-1 text-xs text-ink-muted">
            {t("cut.several.size")}
          </p>
          {CUT_WINDOWS.map((window) => (
            <MenuItem
              key={window.postMs}
              onClick={() => {
                change((one) => resizeCut(one, window, replay));
                look(cut.flags[0]);
              }}
            >
              {t("cut.several.window", {
                pre: window.preMs / 1000,
                post: window.postMs / 1000,
              })}
            </MenuItem>
          ))}
          {!standing && !onAir && !onlyCopied && (
            <div className="mt-1 border-t border-border-soft pt-1">
              <MenuItem
                checked={copied}
                onClick={() => {
                  setCopied(!copied);
                  setNews(null);
                }}
              >
                {t("cut.copy")}
              </MenuItem>
            </div>
          )}
          {everything.length > 0 && (
            <MenuNote>
              {[
                tp("cut.several.count", chosen.length),
                cutLength({ startMs: 0, endMs: slicesLength(everything) }),
                t("cut.facts.size", {
                  mb: fmt.num(
                    Math.max(
                      1,
                      Math.round(
                        cutBytes(
                          everything,
                          video.bytesPerSecond ?? limits.bytesPerSecond,
                          standing,
                        ) /
                          1024 ** 2,
                      ),
                    ),
                  ),
                }),
              ].join(" · ")}
            </MenuNote>
          )}
        </Popup>
        <CloseButton onClose={onClose} disabled={saving} />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[clamp(220px,31%,312px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-6 px-6 pb-4">
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- The arrows only move between the buttons in it. */}
        <ul
          ref={list}
          onKeyDown={walk}
          className="-m-1 flex flex-col gap-2 overflow-y-auto overscroll-contain p-1"
        >
          {cuts.map((one) => (
            <CutRow
              key={one.id}
              cut={one}
              replay={replay}
              pictures={pictures}
              name={nameOf(one)}
              marked={marked.has(one.id)}
              picked={one.id === picked}
              state={rows[one.id]}
              warning={warnings.get(one.id)}
              disabled={saving}
              onMark={() => {
                const next = new Set(marked);
                if (!next.delete(one.id)) next.add(one.id);
                mark(next);
              }}
              onPick={() => pick(one.id)}
            />
          ))}
        </ul>
        <div className="flex min-w-0 flex-col">
          <CutStage
            id={picked}
            video={video}
            framings={framings}
            upright={standing}
            disabled={saving}
            at={at}
            onToggle={() => (playing ? video.stop() : video.play(cut))}
            onFind={() => void find(picked, slices)}
            className="flex-1"
          />
          <div className="mt-3 flex items-center gap-3">
            <Button
              className="size-12 shrink-0 px-0"
              disabled={state !== "ready" || saving}
              aria-label={t(playing ? "cut.stop" : "cut.play")}
              onClick={() => (playing ? video.stop() : video.play(cut))}
            >
              {playing ? (
                <Pause className="size-5 fill-current" aria-hidden />
              ) : (
                <Play className="size-5 fill-current" aria-hidden />
              )}
            </Button>
            <div className="-my-2 min-w-0 flex-1">
              <Strip
                key={picked}
                short
                replay={replay}
                range={cut}
                flags={cut.flags}
                pictures={pictures}
                clock={video.clock}
                disabled={saving}
                onChange={(range, end) => {
                  change((one) => ({ ...one, ...range }), picked);
                  look(lookAt(range, end));
                }}
                onShow={(ms) => look(ms, true)}
              />
            </div>
          </div>
        </div>
      </div>

      {(news || said) && (
        <div className="px-6 pb-3">
          <CutLine
            news={news}
            notice={said}
            onRetry={failed.length ? () => void save(failed) : undefined}
          />
        </div>
      )}

      <div className="flex items-center gap-3 border-t border-border-soft px-6 py-4">
        {turnable && (
          <ShapeChoice
            upright={upright}
            blocked={onAir}
            disabled={saving}
            onChange={(next) => {
              setUpright(next);
              chooseForCuts({ upright: next });
              // The ones already saved may be wanted in the other shape as well.
              setMarked(new Set([...marked, ...Object.keys(rows)]));
              setRows({});
              setNews(null);
            }}
          />
        )}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 text-sm text-ink-muted">
          {!saving && (
            <>
              <Folder path={dir}>
                {tp("cut.folder", chosen.length, { folder })}
              </Folder>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void changeFolder()}
              >
                {t("cut.folder.change")}
              </Button>
            </>
          )}
        </div>
        <SaveCuts
          label={
            chosen.length
              ? tp("cut.save.several", chosen.length)
              : t("cut.save.none")
          }
          mine={saving}
          disabled={
            !chosen.length || worst?.notice === "parts" || (standing && onAir)
          }
          onSave={() => void save(chosen)}
        />
      </div>
    </div>
  );
}

const rowIn = (list: HTMLElement | null, id: string) =>
  list?.querySelector<HTMLElement>(`[data-cut="${id}"]`);

/** Says the name of the folder, and the way to it for whoever stops there. */
function Folder({ path, children }: { path: string; children: string }) {
  const text = <span className="truncate">{children}</span>;
  return path ? <Tooltip content={path}>{text}</Tooltip> : text;
}
