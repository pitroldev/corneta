import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Copy,
  FolderInput,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { MenuItem, MenuNote, Popup } from "../../../components/Popup";
import { SyncControl } from "../../../components/replay/SyncControl";
import { Button, IconButton } from "../../../components/ui";
import type { ClipExportFormat } from "../../../lib/api";
import {
  cutAround,
  cutBytes,
  cutNotice,
  cutSlices,
  cutSlug,
  jumpsInside,
  limits,
  takesAll,
  type Cut,
  type CutRange,
} from "../../../lib/export/cuts";
import { collectMoments } from "../../../lib/export/moments";
import { useI18n } from "../../../lib/i18n";
import { enhancedCodecLabel, type ReplayIndex } from "../../../lib/replay";
import type { SessionData } from "../../../lib/types";
import { useCompactWindow } from "../../../lib/useMediaQuery";
import { cn, errMsg } from "../../../lib/utils";
import { chooseForCuts, useCutChoices } from "./choices";
import { CutLine } from "./CutLine";
import { CutStage } from "./CutStage";
import { folderName, savedNews, type CutNews } from "./news";
import { requestedCut, type CutRequest } from "./request";
import { SaveCuts, ShapeChoice } from "./SaveCuts";
import {
  saveCutElsewhere,
  saveCuts,
  useSaving,
  type CutsSaved,
} from "./saving";
import { lookAt, NOTICE, tellAbove, useOnAir } from "./shared";
import { Strip } from "./Strip";
import { useCutVideo } from "./useCutVideo";
import { useFramings } from "./useFramings";
import { useHdrFiles } from "./useHdrFiles";
import { usePictures } from "./usePictures";

const ID = "cut";

/** Takes the place of the report, which stays as it was for the way back. */
export function CutScreen(props: {
  request: CutRequest;
  data: SessionData;
  sessionId: string;
  /** With at least one recorded segment. */
  replay: ReplayIndex;
  onOffsetChange: (offsetMs: number) => void;
  onClose: () => void;
}) {
  const [report] = useState(() => document.getElementById("screen-scroll"));
  useLayoutEffect(() => {
    if (!report) return;
    const opener = document.activeElement;
    for (const video of report.querySelectorAll("video")) video.pause();
    report.inert = true;
    report.style.visibility = "hidden";
    return () => {
      report.inert = false;
      report.style.visibility = "";
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [report]);
  return report?.parentElement
    ? createPortal(<OneCut {...props} />, report.parentElement)
    : null;
}

function OneCut({
  request,
  data,
  sessionId,
  replay,
  onOffsetChange,
  onClose,
}: Parameters<typeof CutScreen>[0]) {
  const i18n = useI18n();
  const { t, tp, fmt } = i18n;
  const compact = useCompactWindow();
  const onAir = useOnAir();

  const [trying, setTrying] = useState<number | null>(null);
  const plan = useCallback(
    (offsetMs: number): [ReplayIndex, Cut] => {
      const tuned =
        offsetMs === replay.offsetMs ? replay : { ...replay, offsetMs };
      const { moments } = collectMoments(data, [], tuned);
      // Moved out of what was recorded, there is still the recording to cut.
      const cut =
        requestedCut(request, moments, tuned) ?? cutAround(0, [], tuned)!;
      return [tuned, cut];
    },
    [data, replay, request],
  );
  const offsetMs = trying ?? replay.offsetMs;
  const [tuned, cut] = useMemo(() => plan(offsetMs), [offsetMs, plan]);

  const [own, setOwn] = useState<CutRange | null>(null);
  const { startMs, endMs } = own ?? cut;
  const range = useMemo(() => ({ startMs, endMs }), [startMs, endMs]);
  const [at, setAt] = useState(cut.flags[0]);
  const video = useCutVideo(tuned, at);
  const look = (ms: number) => {
    setAt(ms);
    video.show(ms);
  };

  const pictures = usePictures();
  const framings = useFramings(pictures);
  const { playing, state, size, codec } = video;
  useEffect(
    () => (playing ? pictures?.hold() : undefined),
    [pictures, playing],
  );

  const { upright: wanted, dir } = useCutChoices();
  // A recording already made upright has nothing to choose.
  const turnable = size.width > size.height;
  const [upright, setUpright] = useState(wanted && !onAir);
  const standing = upright && turnable;
  const [copied, setCopied] = useState(false);
  const slices = useMemo(() => cutSlices(tuned, range), [tuned, range]);
  const job = useSaving((s) => s.job);
  const [saving, setSaving] = useState(false);
  const undecided =
    standing &&
    !saving &&
    state === "ready" &&
    framings.decided(ID) === undefined &&
    framings.searching === null;
  const { find } = framings;
  useEffect(() => {
    if (undecided) void find(ID, slices);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- The camera does not move with the ends.
  }, [undecided, find]);

  const [news, setNews] = useState<CutNews | null>(null);
  // What came out is told over what the next one risks, which a live changes.
  const [wasOnAir, setWasOnAir] = useState(onAir);
  if (wasOnAir !== onAir) {
    setWasOnAir(onAir);
    setNews(null);
  }
  const [syncing, setSyncing] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const change = (next: CutRange | null) => {
    setOwn(next);
    setNews(null);
  };
  const hdr = useHdrFiles(standing || onAir ? [] : slices)(slices);
  const notice = cutNotice({
    slices,
    upright: standing,
    turnable,
    onAir,
    hdr,
    copied,
    whole: takesAll(tuned, range),
    jumps: jumpsInside(tuned, range),
  });
  const latest = useRef(notice);
  useEffect(() => {
    latest.current = notice;
  }, [notice]);
  const blocked =
    !slices.length ||
    notice === "parts" ||
    (standing && onAir) ||
    state === "missing";

  const save = async (elsewhere: boolean) => {
    video.stop();
    framings.stop();
    setNews(null);
    setSaving(true);
    const format: ClipExportFormat = standing
      ? "vertical"
      : copied
        ? "copy"
        : "exact";
    const clip = {
      slug: cutSlug({ ...cut, ...range }, t("cut.file")),
      slices,
      ...(standing && { reframe: framings.decided(ID) }),
    };
    let result: CutsSaved | null = null;
    let failure: CutNews | null = null;
    let folder = dir;
    try {
      if (elsewhere) {
        const saved = await saveCutElsewhere(clip, format);
        folder = saved?.path.replace(/[\\/][^\\/]*$/, "") ?? "";
        result = saved && { ...NOTHING_SAVED, saved: [saved] };
      } else result = await saveCuts(dir, [clip], format);
    } catch (reason) {
      const text = errMsg(reason);
      failure = { tone: "bad", title: t("cut.failed"), text, opens: false };
    }
    const found = result?.found[clip.slug];
    const told =
      failure ?? (result && savedNews(result, folderName(folder, t), i18n));
    // The next cut may risk what this one did not, when a live began meanwhile.
    const unread = latest.current !== null && latest.current !== notice;
    if (alive.current) {
      if (found !== undefined) framings.learn(ID, { found });
      setSaving(false);
      if (!unread) return setNews(told);
    }
    if (told) tellAbove(told, t);
  };

  const toggle = () => (playing ? video.stop() : video.play(range));
  const leave = useRef(onClose);
  useEffect(() => {
    leave.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      leave.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const megabytes =
    cutBytes(slices, video.bytesPerSecond ?? limits.bytesPerSecond, standing) /
    1024 ** 2;
  const name = cut.label
    ? t("cut.title", { name: cut.label })
    : t("cut.title.plain");

  return (
    <section
      aria-label={name}
      className={cn(
        "absolute inset-0 flex flex-col overflow-y-auto",
        compact ? "px-4 py-3" : "px-8 py-5",
      )}
    >
      <div className="flex h-10 shrink-0 items-center gap-2">
        <IconButton
          label={t("cut.back")}
          className="-ml-2"
          onClick={() => leave.current()}
        >
          <ArrowLeft className="size-5" />
        </IconButton>
        <h2
          ref={title}
          tabIndex={-1}
          className="min-w-0 flex-1 truncate text-2xl leading-tight outline-none"
        >
          {name}
        </h2>
        <Popup
          menu
          label={t("cut.more")}
          className="w-80"
          trigger={(props) => (
            <IconButton label={t("cut.more")} {...props}>
              <MoreHorizontal className="size-5" />
            </IconButton>
          )}
        >
          <MenuItem
            icon={FolderInput}
            disabled={blocked || saving || job !== null}
            onClick={() => void save(true)}
          >
            {t("cut.elsewhere")}
          </MenuItem>
          <MenuItem
            icon={RotateCcw}
            disabled={!own}
            onClick={() => {
              change(null);
              look(cut.flags[0]);
            }}
          >
            {t("cut.reset")}
          </MenuItem>
          {"epoch" in request && (
            <MenuItem icon={Timer} onClick={() => setSyncing(true)}>
              {t("replay.sync")}
            </MenuItem>
          )}
          {!standing && !onAir && !hdr && (
            <MenuItem
              icon={Copy}
              checked={copied}
              onClick={() => {
                setCopied(!copied);
                setNews(null);
              }}
            >
              {t("cut.copy")}
            </MenuItem>
          )}
          <MenuNote>
            <p>
              {[
                `${size.width}×${size.height}`,
                enhancedCodecLabel(codec) ?? "H.264",
                tp("cut.facts.files", new Set(slices.map((s) => s.path)).size),
                t("cut.facts.size", {
                  mb: fmt.num(Math.max(1, Math.round(megabytes))),
                }),
              ].join(" · ")}
            </p>
            <p className="mt-1.5">{t("cut.facts.keys")}</p>
          </MenuNote>
        </Popup>
      </div>

      <CutStage
        id={ID}
        video={video}
        framings={framings}
        upright={standing}
        at={at}
        onToggle={toggle}
        onFind={() => void find(ID, slices)}
        className="mt-3 aspect-video min-h-36 w-full shrink"
      />

      <div className="mt-3 shrink-0 rounded-lg bg-surface">
        <Strip
          replay={tuned}
          range={range}
          flags={cut.flags}
          pictures={pictures}
          clock={video.clock}
          onChange={(next, end) => {
            change(next);
            look(lookAt(next, end));
          }}
          onShow={(ms) => {
            setAt(ms);
            video.show(ms, true);
          }}
        />
        {syncing && (
          <div className="border-t border-border-soft px-5 py-1.5">
            <SyncControl
              sessionId={sessionId}
              offsetMs={offsetMs}
              onTry={(ms) => {
                setTrying(ms);
                look(plan(ms)[1].flags[0]);
              }}
              onChange={(ms) => {
                setTrying(null);
                onOffsetChange(ms);
                look(plan(ms)[1].flags[0]);
              }}
            />
          </div>
        )}
      </div>

      <div className="mt-auto flex shrink-0 flex-col gap-2.5 pt-2.5">
        <CutLine
          news={news}
          notice={
            job && !saving
              ? t("cut.saving.other")
              : notice &&
                t(NOTICE[notice], { n: slices.length, max: limits.maxParts })
          }
        />
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="h-11"
            disabled={state !== "ready"}
            onClick={toggle}
          >
            {playing ? (
              <Pause className="size-4 fill-current" aria-hidden />
            ) : (
              <Play className="size-4 fill-current" aria-hidden />
            )}
            {t(playing ? "cut.stop" : "cut.play")}
          </Button>
          {turnable && (
            <ShapeChoice
              upright={upright}
              blocked={onAir}
              disabled={saving}
              onChange={(next) => {
                setUpright(next);
                setNews(null);
                chooseForCuts({ upright: next });
              }}
            />
          )}
          <span className="flex-1" />
          <SaveCuts
            label={t("cut.save")}
            mine={saving}
            disabled={blocked}
            onSave={() => void save(false)}
          />
        </div>
      </div>
    </section>
  );
}

const NOTHING_SAVED: CutsSaved = {
  dir: "",
  saved: [],
  failures: [],
  cancelled: false,
  missingBytes: 0,
  found: {},
};
