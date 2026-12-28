import { MonitorPlay, Play, Tv2 } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Tooltip } from "../../../components/Tooltip";
import { Button } from "../../../components/ui";
import { api } from "../../../lib/api";
import { encoderApp } from "../../../lib/encoder";
import { useI18n, useT } from "../../../lib/i18n";
import { isRunning } from "../../../lib/liveTargets";
import { useObsScenes } from "../../../lib/obsScenes";
import { cornerAcross, isAtTop } from "../../../lib/overlayScene";
import { useStore } from "../../../lib/store";
import { toast } from "../../../lib/toast";
import type { AlertKind, AppSettings } from "../../../lib/types";
import { useConfirm } from "../../../lib/useConfirm";
import { useCounters } from "../../../lib/useCounters";
import { useCompactWindow } from "../../../lib/useMediaQuery";
import { cn, errMsg } from "../../../lib/utils";
import {
  areaOf,
  codeFor,
  pageOf,
  type Area,
} from "../../../overlay/code/options";
import type { StreamCounter } from "../../../overlay/counter";
import type { Surface } from "../../../overlay/look";
import { OPTIONS, type Look } from "../../../overlay/options";
import { isShown } from "../../../overlay/rules";
import { sampleAlert } from "../../../overlay/samples";
import { wordsIn } from "../../../overlay/words";
import { AirBadge } from "../../overlays/AirLine";
import { CodeActions } from "./code/CodeSection";
import { Desk } from "./code/Desk";
import { Split } from "./code/Split";
import OverlayPreview, { type PreviewHandle } from "./OverlayPreview";
import { regionOf, SCENE_IDS, SCENES, SCREEN, type SceneId } from "./scenes";
import { useStudio } from "./studio";

const ZOOMS = ["close", "screen"] as const;
type Zoom = (typeof ZOOMS)[number];

/** What has to fit in a close look, in pixels of the stream. */
const CLOSE: Area = { width: 760, height: 570 };
/** The same beside the editor, where there is less room to see it. */
const CLOSER: Record<Surface, Area> = {
  chat: { width: 600, height: 460 },
  alerts: { width: 860, height: 440 },
  highlight: { width: 820, height: 400 },
  counter: { width: 480, height: 300 },
};
function upClose(
  { overlayCode }: AppSettings,
  surface: Surface,
  coding: boolean,
  kind?: AlertKind,
): Area {
  const code = codeFor(overlayCode, surface, kind);
  if (pageOf(code) !== "streamlabs") return coding ? CLOSER[surface] : CLOSE;
  const { width, height } = areaOf(surface, code);
  return { width: width + 40, height: height + 40 };
}

/** The smallest part of the screen in this proportion where the area fits. */
function around({ width, height }: Area, ratio: number): Area {
  const across = Math.max(width, height * ratio);
  return {
    width: Math.round(Math.min(SCREEN.width, across)),
    height: Math.round(Math.min(SCREEN.height, across / ratio)),
  };
}

const USUAL = 4 / 3;

/** How much of the room the preview starts with beside the editor. */
const SHARE = 0.45;
/** Somebody who pasted a theme looks at it more than at what is in it. */
const THEME_SHARE = 0.6;

/** The proportion of a box, so that what is inside can take all of it. */
function useRatio() {
  const box = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(USUAL);
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width && height) setRatio(width / height);
    });
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);
  return [box, ratio] as const;
}

/** The preview, what is behind it and ways to see it move. */
export function Stage({
  preview,
  settings,
}: {
  preview: Ref<PreviewHandle>;
  /** With the change under way, which the controls do not have yet. */
  settings: AppSettings;
}) {
  const { t } = useI18n();
  const { surface, kind, coding, writing, air } = useStudio();
  const [scene, setScene] = useState<SceneId | "obs">("night");
  const [zoom, setZoom] = useState<Zoom>("close");
  const [share, setShare] = useState<number | null>(null);
  const [room, ratio] = useRatio();
  const usesObs = useStore(
    (s) =>
      s.config !== null && encoderApp(s.config.settings, s.obsEnv) === "obs",
  );
  const { list, problem, pictures } = useObsScenes(scene === "obs", true);
  const shot = list?.onAir ? pictures[list.onAir] : undefined;
  const all = useCounters();
  const counters = useMemo(() => all.filter(({ shown }) => shown), [all]);

  const size =
    zoom === "screen"
      ? SCREEN
      : around(
          upClose(settings, surface, coding, kind ?? undefined),
          coding ? ratio : USUAL,
        );
  const wide = coding && writing.wide;
  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-3 p-4">
      <Split
        across={wide}
        share={share ?? (writing.use === "streamlabs" ? THEME_SHARE : SHARE)}
        onShare={setShare}
        label={t("look.code.split")}
        first={
          <div
            ref={room}
            className="grid min-h-0 flex-1 place-items-center [container-type:size]"
          >
            <div
              className="relative"
              style={{
                width: `min(100cqw,${(100 * size.width) / size.height}cqh)`,
              }}
            >
              <Draggable width={size.width}>
                <OverlayPreview
                  ref={preview}
                  surface={surface}
                  settings={settings}
                  region={regionOf(settings, surface, size)}
                  picture={
                    scene === "obs" ? (shot ?? SCENES.night) : SCENES[scene]
                  }
                  counters={counters}
                  report={writing.report}
                  className="rounded-md"
                />
              </Draggable>
              {air && (
                <AirBadge
                  waiting={air.waiting}
                  corner={cornerAcross(settings, surface)}
                />
              )}
            </div>
          </div>
        }
        second={coding && writing.use && <Desk use={writing.use} />}
      />
      {scene === "obs" && !shot && (
        <p role="status" className="text-xs text-ink-muted">
          {t(`look.stage.${problem ?? "looking"}`)}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {coding ? (
          <Tryouts />
        ) : (
          <div
            role="group"
            aria-label={t("look.stage.scene")}
            className="flex min-w-0 gap-1.5"
          >
            {SCENE_IDS.map((id) => (
              <SceneButton
                key={id}
                label={t(`look.stage.scene.${id}`)}
                picture={SCENES[id]}
                on={scene === id}
                onPick={() => setScene(id)}
              />
            ))}
            {usesObs && (
              <SceneButton
                label={t("look.stage.scene.obs")}
                picture={shot}
                on={scene === "obs"}
                onPick={() => setScene("obs")}
              />
            )}
          </div>
        )}
        <div
          role="group"
          aria-label={t("look.stage.zoom")}
          className={cn("flex rounded-md bg-surface-2", wide && "mr-auto")}
        >
          {ZOOMS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={zoom === id}
              onClick={() => setZoom(id)}
              className={cn(
                "h-8 rounded-md px-3 text-[13px] font-bold transition-colors",
                zoom === id
                  ? "bg-surface-3 text-ink"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              {t(`look.stage.zoom.${id}`)}
            </button>
          ))}
        </div>
        {/* The panel that has them is out of sight. */}
        {wide && <CodeActions />}
      </div>
      {!coding && (
        <div className="flex shrink-0 items-center gap-4 max-[900px]:gap-3">
          {air && <OnAir settings={air.saved} counters={counters} />}
          <Tryouts />
        </div>
      )}
    </section>
  );
}

/** What viewers have meanwhile, to compare with. */
function OnAir({
  settings,
  counters,
}: {
  settings: AppSettings;
  counters: readonly StreamCounter[];
}) {
  const t = useT();
  const { surface, kind, big } = useStudio();
  const live = useStore((s) => isRunning(s.snapshot));
  const small = useCompactWindow();
  const view = useRef<PreviewHandle>(null);
  useEffect(() => {
    if (kind) view.current?.replay({ kind, big, quiet: true });
  }, [kind, big]);
  const area = upClose(settings, surface, true, kind ?? undefined);
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-md",
        small ? "w-40 max-[900px]:w-36" : "w-[212px]",
      )}
    >
      <OverlayPreview
        ref={view}
        surface={surface}
        settings={settings}
        region={regionOf(settings, surface, around(area, 16 / 9))}
        picture={SCENES.night}
        counters={counters}
      />
      <span
        className={cn(
          "absolute left-1.5 z-40 flex items-center gap-1.5 rounded-sm px-1.5 font-display font-extrabold",
          live ? "bg-live text-night" : "bg-surface-3 text-ink",
          isAtTop(settings, surface) ? "bottom-1.5" : "top-1.5",
          small ? "text-xs leading-5" : "text-[13px] leading-6",
        )}
      >
        {live && (
          <span className="size-2 rounded-full bg-current" aria-hidden />
        )}
        {t(live ? "overlays.air.now" : "overlays.air.now.off")}
      </span>
    </div>
  );
}

/** Near its place on the screen, the overlay goes back to it. */
const MAGNET = 12;
/** Less than this was a click. */
const STILL = 3;

/** Lets the mouse push the overlay around, in pixels of the stream. */
function Draggable({
  width,
  children,
}: {
  /** How many of them fit across. */
  width: number;
  children: ReactNode;
}) {
  const { look, set, sketchLook } = useStudio();
  const grip = useRef<{ x: number; y: number; scale: number } | null>(null);
  const [holding, setHolding] = useState(false);
  const moved = (e: PointerEvent): Look | null => {
    const from = grip.current;
    if (!from) return null;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (!holding && Math.hypot(dx, dy) < STILL) return null;
    const to = (key: "nudgeX" | "nudgeY", by: number) => {
      const { min, max, step } = OPTIONS[key];
      const at = look[key] + by * from.scale;
      if (Math.abs(at) < MAGNET) return 0;
      return Math.min(max, Math.max(min, Math.round(at / step) * step));
    };
    return { nudgeX: to("nudgeX", dx), nudgeY: to("nudgeY", dy) };
  };
  const stop = () => {
    grip.current = null;
    setHolding(false);
  };
  return (
    <div
      className={cn(
        "touch-none select-none",
        holding ? "cursor-grabbing" : "cursor-grab",
      )}
      onPointerDown={(e) => {
        if (e.button) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        grip.current = {
          x: e.clientX,
          y: e.clientY,
          scale: width / e.currentTarget.clientWidth,
        };
      }}
      onPointerMove={(e) => {
        const next = moved(e);
        if (!next) return;
        setHolding(true);
        sketchLook(next);
      }}
      onPointerUp={(e) => {
        const next = moved(e);
        stop();
        if (next) set(next);
      }}
      onPointerCancel={() => {
        stop();
        sketchLook(null);
      }}
    >
      {children}
    </div>
  );
}

function SceneButton({
  label,
  picture,
  on,
  onPick,
}: {
  label: string;
  picture?: string;
  on: boolean;
  onPick: () => void;
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={onPick}
        style={{ backgroundImage: picture && `url("${picture}")` }}
        className={cn(
          "grid h-8 w-14 place-items-center rounded-md border-2 bg-surface-2 bg-cover bg-center",
          on ? "border-brass" : "border-border-soft hover:border-brass/60",
        )}
      >
        {!picture && <MonitorPlay className="size-4" aria-hidden />}
      </button>
    </Tooltip>
  );
}

/** Plays the overlay here or sends an example to the real one. */
function Tryouts() {
  const { t, locale } = useI18n();
  const { surface, settings, kind, big, play, writing, air } = useStudio();
  const live = useStore((s) => isRunning(s.snapshot));
  const step = useConfirm(5000, { resetKey: surface });
  const alert = kind ?? "tip";
  const send = async () => {
    // The whole audience would see it.
    if (surface === "counter" || (live && !step.confirm())) return;
    try {
      if (surface === "alerts")
        await api.overlayTest(
          sampleAlert(
            alert,
            wordsIn(locale),
            settings.overlayAlertRules[alert],
            big,
          ),
        );
      else if (surface === "chat") await api.overlayChatTest();
      else await api.overlayHighlightTest();
      toast.success(t(`chat.overlay.test.${surface}`));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => play()}>
        <Play
          className="size-3.5 fill-current max-[900px]:hidden"
          aria-hidden
        />
        {t("look.stage.replay")}
      </Button>
      {surface !== "counter" && (
        <Button
          size="sm"
          variant={step.armed ? "danger" : "ghost"}
          disabled={
            // OBS would show it with what it had before.
            air?.waiting ||
            writing.dirty ||
            // An alert that is turned off would not show up there either.
            (surface === "alerts" && !isShown(settings, alert))
          }
          title={
            air?.waiting
              ? t(live ? "overlays.air.first" : "overlays.air.first.off")
              : writing.dirty
                ? t("look.code.wait")
                : undefined
          }
          onClick={() => void send()}
        >
          <Tv2 className="size-4 max-[900px]:hidden" aria-hidden />
          {t(step.armed ? "look.stage.test.live" : "look.stage.test")}
        </Button>
      )}
    </div>
  );
}
