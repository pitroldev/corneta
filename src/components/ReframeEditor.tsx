import { Slider } from "./Slider";
import { useConfirm } from "../lib/useConfirm";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { bold, useI18n } from "../lib/i18n";
import {
  Camera,
  Check,
  Crosshair,
  Heart,
  MessageCircle,
  Share2,
  Smartphone,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { encoderApp } from "../lib/encoder";
import { obsFailure } from "../lib/obsErrors";
import { useObsScenes } from "../lib/obsScenes";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { Modal } from "./Modal";
import { PLATFORMS } from "../lib/platforms";
import {
  DEFAULT_SPLIT_TOP,
  MAX_SCENE_CROPS,
  SPLIT_RATIO,
  cropDraft,
  cropRegions,
  draftReframe,
  splitHeights,
  type CropDraft,
  type CropRegion,
  type RegionId,
} from "../lib/reframe";
import type { CropBox, Target } from "../lib/types";
import { cn } from "../lib/utils";
import { GhostScene, OutsideShade } from "./CropStage";
import { SceneRail } from "./SceneRail";
import { Button } from "./ui";

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** The main frame keeps its original slider floor; a webcam in a corner needs a tighter crop. */
const ZOOM_FLOOR: Record<RegionId, number> = { main: 0.4, camera: 0.15 };
const CENTERED: Record<RegionId, CropBox> = {
  main: { x: 0.5, y: 0.5, zoom: 1 },
  camera: { x: 0.5, y: 0.5, zoom: DEFAULT_SPLIT_TOP.zoom },
};

export function ReframeEditor({
  target,
  onClose,
}: {
  target: Target;
  onClose: () => void;
}) {
  const { t, fmt } = useI18n();
  const updateTarget = useStore((s) => s.updateTarget);
  const preset =
    target.encoding.preset ?? PLATFORMS[target.platformId].recommended;

  const { reframe: saved, sceneReframes: savedScenes = [] } = target.encoding;
  const [shared, setShared] = useState(() => cropDraft(saved));
  const [own, setOwn] = useState<ReadonlyMap<string, CropDraft>>(
    () => new Map(savedScenes.map((crop) => [crop.scene, cropDraft(crop)])),
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [active, setActive] = useState<RegionId>("main");
  const [frame, setFrame] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(true);

  const usesObs = useStore(
    (s) =>
      s.config !== null && encoderApp(s.config.settings, s.obsEnv) === "obs",
  );
  const { list, problem, pictures, takePictures } = useObsScenes(usesObs);
  const inObs = list?.scenes ?? [];
  // A crop stays reachable while its scene is in another collection or OBS is closed.
  const scenes = [
    ...inObs,
    ...[...own.keys()].filter((name) => !inObs.includes(name)),
  ];
  const scene = picked !== null && scenes.includes(picked) ? picked : null;
  const follows = scene !== null && !own.has(scene);
  const full = follows && own.size >= MAX_SCENE_CROPS;
  const draft = (scene !== null && own.get(scene)) || shared;
  const regions = cropRegions(draft, preset);
  const split = regions.length > 1;
  const focus: RegionId = split ? active : "main";

  const change = (edit: (draft: CropDraft) => CropDraft) => {
    if (scene === null) setShared(edit);
    else if (!full)
      setOwn((all) => new Map(all).set(scene, edit(all.get(scene) ?? shared)));
  };
  const editRegion = (id: RegionId, edit: (box: CropBox) => CropBox) => {
    const before = draft[id];
    const after = edit(before);
    // Only a real change takes a scene off the shared crop.
    if (
      after.x !== before.x ||
      after.y !== before.y ||
      after.zoom !== before.zoom
    )
      change((d) => ({ ...d, [id]: edit(d[id]) }));
  };
  const setRatio = (ratio: number) => {
    if (ratio !== draft.ratio) change((d) => ({ ...d, ratio }));
  };
  const setZoom = (value: number) =>
    editRegion(focus, (box) => ({
      ...box,
      zoom: Number((floor + 1 - value).toFixed(2)),
    }));
  const shareAgain = () =>
    setOwn((all) => {
      const next = new Map(all);
      if (scene !== null) next.delete(scene);
      return next;
    });

  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<
    (CropRegion & { px: number; py: number; moved: boolean }) | null
  >(null);
  const rafId = useRef<number | null>(null);
  const pendingXY = useRef<{ id: RegionId; x: number; y: number } | null>(null);
  const flush = () => {
    const pending = pendingXY.current;
    if (pending)
      editRegion(pending.id, (box) => ({
        ...box,
        x: pending.x,
        y: pending.y,
      }));
  };

  const onPointerDown = (region: CropRegion) => (e: React.PointerEvent) => {
    setActive(region.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { ...region, px: e.clientX, py: e.clientY, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !stageRef.current) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    // A click that shakes a little is not a drag.
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true;
    const r = stageRef.current.getBoundingClientRect();
    const nl = clamp(d.left + dx / r.width, 0, 1 - d.w);
    const nt = clamp(d.top + dy / r.height, 0, 1 - d.h);
    pendingXY.current = {
      id: d.id,
      x: 1 - d.w > 0 ? nl / (1 - d.w) : 0.5,
      y: 1 - d.h > 0 ? nt / (1 - d.h) : 0.5,
    };
    if (rafId.current == null) {
      rafId.current = requestAnimationFrame(() => {
        rafId.current = null;
        flush();
      });
    }
  };
  const onPointerUp = () => {
    drag.current = null;
    if (rafId.current != null) {
      cancelAnimationFrame(rafId.current);
      rafId.current = null;
    }
    flush();
    pendingXY.current = null;
  };
  useEffect(
    () => () => {
      if (rafId.current != null) cancelAnimationFrame(rafId.current);
    },
    [],
  );

  // The shared crop is drawn over a scene that uses it.
  const sharing = inObs.filter((name) => !own.has(name));
  const onAir = list?.onAir ?? null;
  const backdrop =
    scene ??
    (onAir !== null && !own.has(onAir) ? onAir : (sharing[0] ?? onAir));
  const picture = (backdrop !== null && pictures[backdrop]) || frame;
  const capture = async () => {
    setCapturing(true);
    try {
      if (!problem && backdrop !== null && inObs.includes(backdrop))
        await takePictures([backdrop]);
      else setFrame(`data:image/jpeg;base64,${await api.captureFrame(t)}`);
    } catch (e) {
      toast.error(obsFailure(e).message);
    } finally {
      setCapturing(false);
    }
  };

  const result = () => ({
    reframe: draftReframe(shared, saved),
    sceneReframes:
      own.size > 0
        ? [...own].map(([name, crop]) => ({
            scene: name,
            ...draftReframe(
              crop,
              savedScenes.find((s) => s.scene === name),
            ),
          }))
        : undefined,
  });
  const [initial] = useState(() => JSON.stringify(result()));
  const dirty = JSON.stringify(result()) !== initial || frame != null;

  const discard = useConfirm(5000, { minDelayMs: 400 });
  const requestClose = () => {
    if (!dirty || discard.confirm()) onClose();
  };
  const live = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const save = () => {
    updateTarget(target.id, {
      encoding: { ...target.encoding, ...result() },
    });
    toast.success(
      t(
        live
          ? "platforms.reframe.saved.toastLive"
          : "platforms.reframe.saved.toast",
      ),
    );
    onClose();
  };

  // Use the native ingest flag; chat viewer counts do not indicate an OBS signal.
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const nudge = (id: RegionId, dx: number, dy: number) =>
    editRegion(id, (box) => ({
      ...box,
      x: clamp(box.x + dx, 0, 1),
      y: clamp(box.y + dy, 0, 1),
    }));

  const regionName = (id: RegionId) =>
    id === "camera"
      ? t("platforms.reframe.region.camera")
      : t("platforms.reframe.region.main");
  const cropLabel = (id: RegionId) =>
    !split
      ? t("platforms.reframe.crop.aria")
      : id === "camera"
        ? t("platforms.reframe.camera.aria")
        : t("platforms.reframe.main.aria");

  const regionBackground = (id: RegionId): CSSProperties | undefined => {
    const region = regions.find((r) => r.id === id);
    if (!picture || !region) return undefined;
    return {
      backgroundImage: `url("${picture}")`,
      backgroundSize: `${100 / region.w}% ${100 / region.h}%`,
      backgroundPosition: `${draft[id].x * 100}% ${draft[id].y * 100}%`,
    };
  };
  const stageBackground = picture
    ? { backgroundImage: `url("${picture}")`, backgroundSize: "cover" }
    : undefined;
  const heights = split ? splitHeights(preset.height, draft.ratio) : null;
  const floor = ZOOM_FLOOR[focus];
  const zoom = draft[focus].zoom;
  const layouts: { id: CropDraft["layout"]; label: string }[] = [
    { id: "single", label: t("platforms.reframe.layout.single") },
    { id: "split", label: t("platforms.reframe.layout.split") },
  ];
  const showRail = usesObs || own.size > 0;
  const railHint =
    !usesObs || !problem
      ? undefined
      : t(
          problem === "closed"
            ? "platforms.reframe.scenes.closed"
            : "platforms.reframe.scenes.unlinked",
        );

  return (
    <Modal
      title={t("platforms.reframe.title")}
      onClose={requestClose}
      // The 16:9 stage grows with the width, so short windows narrow the modal to keep the footer in view.
      className={cn(
        "rounded-xl bg-surface p-6 pop [@media(max-height:640px)]:p-5 [@media(max-height:640px)]:pb-2",
        showRail
          ? "max-w-[57rem] [@media(max-height:640px)]:max-w-[49rem]"
          : "max-w-3xl [@media(max-height:640px)]:max-w-2xl",
      )}
    >
      <div className="mb-1 flex items-center justify-between">
        <h3 id="reframe-title" className="flex items-center gap-2 text-xl">
          <Crosshair className="size-5 text-brass" />{" "}
          {t("platforms.reframe.titleWithTarget", { target: target.name })}
        </h3>
        <button
          onClick={requestClose}
          className="grid size-8 place-items-center text-ink-faint hover:text-ink"
          aria-label={t("platforms.reframe.close")}
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2 [@media(max-height:640px)]:mb-3">
        <p className="min-w-0 flex-1 text-sm text-ink-muted">
          {scene === null ? (
            bold(
              t,
              split ? "platforms.reframe.lede.split" : "platforms.reframe.lede",
              { size: `${preset.width}×${preset.height}` },
            )
          ) : full ? (
            t("platforms.reframe.scenes.full", { max: MAX_SCENE_CROPS })
          ) : follows ? (
            bold(t, "platforms.reframe.scenes.follows", { scene })
          ) : (
            <>
              {bold(t, "platforms.reframe.scenes.hasOwn", { scene })}{" "}
              <button
                type="button"
                onClick={shareAgain}
                className="font-semibold text-brass hover:underline"
              >
                {t("platforms.reframe.scenes.useShared")}
              </button>
            </>
          )}
        </p>
        <div
          role="group"
          aria-label={t("platforms.reframe.layout.aria")}
          className="inline-flex shrink-0 rounded-md border-2 border-border p-0.5"
        >
          {layouts.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={draft.layout === l.id}
              onClick={() => {
                if (draft.layout !== l.id)
                  change((d) => ({ ...d, layout: l.id }));
                setActive(l.id === "split" ? "camera" : "main");
              }}
              className={cn(
                "rounded px-3 py-1 text-xs font-bold transition-colors",
                draft.layout === l.id
                  ? "bg-brass text-brass-ink"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        {showRail && (
          <SceneRail
            scenes={scenes.map((name) => ({
              name,
              own: own.has(name),
              regions: cropRegions(own.get(name) ?? shared, preset),
              picture: pictures[name],
            }))}
            selected={scene}
            onSelect={setPicked}
            hint={railHint}
          />
        )}
        <div className="flex-1">
          <div
            ref={stageRef}
            className="relative aspect-video w-full select-none overflow-hidden rounded-md border-2 border-border bg-surface-2"
            style={stageBackground}
          >
            {!picture && <GhostScene />}
            <ThirdsGrid />
            <OutsideShade regions={regions} />
            {regions.map((g) => {
              const id = g.id;
              const camera = id === "camera";
              return (
                <button
                  key={id}
                  type="button"
                  // WebKit on macOS focuses a clicked button only when its tabIndex is explicit.
                  tabIndex={0}
                  aria-label={cropLabel(id)}
                  aria-pressed={split ? focus === id : undefined}
                  onPointerDown={onPointerDown(g)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onFocus={() => setActive(id)}
                  onKeyDown={(e) => {
                    const step = e.shiftKey ? 0.1 : 0.01;
                    const moves: Record<string, [number, number]> = {
                      ArrowLeft: [-step, 0],
                      ArrowRight: [step, 0],
                      ArrowUp: [0, -step],
                      ArrowDown: [0, step],
                    };
                    const move = moves[e.key];
                    if (!move) return;
                    e.preventDefault();
                    nudge(id, move[0], move[1]);
                  }}
                  className={cn(
                    "absolute cursor-grab touch-none rounded-[3px] border-2 active:cursor-grabbing",
                    camera ? "border-ok" : "border-brass",
                    follows && "border-dashed",
                    split && focus === id && "z-10",
                  )}
                  style={{
                    left: `${g.left * 100}%`,
                    top: `${g.top * 100}%`,
                    width: `${g.w * 100}%`,
                    height: `${g.h * 100}%`,
                  }}
                >
                  <span
                    className={cn(
                      "absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 text-[10px] font-extrabold",
                      // The stage clips anything above it, so a box at the top carries its tag inside.
                      g.top < 0.06
                        ? "top-0 rounded-b"
                        : "-top-px -translate-y-full rounded-t",
                      camera ? "bg-ok text-night" : "bg-brass text-brass-ink",
                    )}
                  >
                    {split ? regionName(id) : "9:16"}
                  </span>
                </button>
              );
            })}
            {!picture && (
              <span className="pointer-events-none absolute left-2 top-2 z-20 rounded bg-brass-ink/75 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brass">
                {t("platforms.reframe.preview")}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center gap-3">
            <span className="w-28 shrink-0 text-xs font-bold uppercase tracking-wide text-ink-faint">
              {split
                ? t("platforms.reframe.zoomOf", { region: regionName(focus) })
                : t("platforms.reframe.zoom")}
            </span>
            <Slider
              showValue={false}
              formatValue={(value) => fmt.dec(1 / (floor + 1 - value)) + "×"}
              min={floor}
              max={1}
              step={0.01}
              value={floor + 1 - zoom}
              aria-label={
                split
                  ? t("platforms.reframe.zoomOf", { region: regionName(focus) })
                  : t("platforms.reframe.zoom")
              }
              onPreview={(v) => {
                if (v != null) setZoom(v);
              }}
              onChange={setZoom}
              className="min-w-24 flex-1"
            />
            <span className="w-9 text-right text-xs font-bold tabular-nums text-ink-muted">
              {fmt.dec(1 / zoom)}×
            </span>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => editRegion(focus, () => CENTERED[focus])}
            >
              {t("platforms.reframe.center")}
            </Button>
          </div>
          {split && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="w-28 shrink-0 text-xs font-bold uppercase tracking-wide text-ink-faint">
                {t("platforms.reframe.split.ratio")}
              </span>
              <Slider
                showValue={false}
                suffix="%"
                min={SPLIT_RATIO.min * 100}
                max={SPLIT_RATIO.max * 100}
                step={1}
                value={Math.round(draft.ratio * 100)}
                aria-label={t("platforms.reframe.split.ratio")}
                onPreview={(v) => {
                  if (v != null) setRatio(v / 100);
                }}
                onChange={(v) => setRatio(v / 100)}
                className="min-w-28 flex-1"
              />
              <span className="w-9 text-right text-xs font-bold tabular-nums text-ink-muted">
                {fmt.num(Math.round(draft.ratio * 100))}%
              </span>
              <div className="inline-flex rounded border border-border bg-surface-2 p-0.5">
                {[0.3, 0.38, 0.5].map((presetRatio) => {
                  const pct = Math.round(presetRatio * 100);
                  const isActive = Math.round(draft.ratio * 100) === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setRatio(presetRatio)}
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors",
                        isActive
                          ? "bg-brass text-brass-ink"
                          : "text-ink-muted hover:text-ink",
                      )}
                    >
                      {pct}/{100 - pct}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">
            {t("platforms.reframe.result")}
          </span>
          <div className="relative flex h-56 flex-col overflow-hidden rounded-md border-2 border-border bg-night [aspect-ratio:9/16] [@media(max-height:640px)]:h-48">
            {heights ? (
              <>
                <div
                  className="relative shrink-0 overflow-hidden"
                  style={{
                    height: `${(heights[0] / preset.height) * 100}%`,
                    ...regionBackground("camera"),
                  }}
                >
                  {!picture && <GhostScene />}
                </div>
                <div
                  className="relative flex-1 overflow-hidden"
                  style={regionBackground("main")}
                >
                  {!picture && <GhostScene />}
                </div>
              </>
            ) : (
              <div
                className="relative grid flex-1 place-items-center"
                style={regionBackground("main")}
              >
                {!picture && <GhostScene />}
                {!picture && (
                  <span className="relative z-10 px-2 text-center text-[11px] font-bold text-ink-faint">
                    9:16
                  </span>
                )}
              </div>
            )}
            {showSafeZones && <MobileSafeZones />}
          </div>
          <button
            type="button"
            aria-pressed={showSafeZones}
            onClick={() => setShowSafeZones((v) => !v)}
            title={t("platforms.reframe.safeZones.hint")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-bold transition-colors",
              showSafeZones
                ? "border-brass bg-brass/15 text-ink"
                : "border-border bg-surface-2 text-ink-muted hover:text-ink",
            )}
          >
            <Smartphone className="size-3.5 text-brass" aria-hidden />
            {t("platforms.reframe.safeZones.label")}
          </button>
        </div>
      </div>

      {/* The scroll area is rounded like the modal, so buttons at its very end lose their corners. */}
      <div className="mt-5 flex items-center justify-between gap-3 [@media(max-height:640px)]:mt-3 [@media(max-height:640px)]:pb-3">
        <Button
          variant="outline"
          size="sm"
          onClick={capture}
          loading={capturing}
        >
          {!capturing && <Camera className="size-4" />}
          {t("platforms.reframe.capture")}
        </Button>
        <div className="flex gap-2">
          <Button
            variant={discard.armed ? "danger" : "ghost"}
            size="sm"
            onClick={requestClose}
          >
            <span role="status">
              {t(
                discard.armed
                  ? "platforms.reframe.discard"
                  : "platforms.reframe.cancel",
              )}
            </span>
          </Button>
          <Button variant="primary" size="sm" onClick={save}>
            <Check className="size-4" /> {t("platforms.reframe.save")}
          </Button>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-ink-faint [@media(max-height:640px)]:hidden">
        {t(
          inObs.length > 0
            ? "platforms.reframe.hint.scenes"
            : ingestLive
              ? "platforms.reframe.hint.live"
              : "platforms.reframe.hint.offline",
        )}
      </p>
    </Modal>
  );
}

function ThirdsGrid() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full text-ink-faint/40"
      aria-hidden
    >
      <line
        x1="33.33%"
        y1="0"
        x2="33.33%"
        y2="100%"
        stroke="currentColor"
        strokeWidth="1"
      />
      <line
        x1="66.66%"
        y1="0"
        x2="66.66%"
        y2="100%"
        stroke="currentColor"
        strokeWidth="1"
      />
      <line
        x1="0"
        y1="33.33%"
        x2="100%"
        y2="33.33%"
        stroke="currentColor"
        strokeWidth="1"
      />
      <line
        x1="0"
        y1="66.66%"
        x2="100%"
        y2="66.66%"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

/** Overlay marking where TikTok, Shorts, and Reels place live headers, action buttons, and captions. */
function MobileSafeZones() {
  const { t } = useI18n();
  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 select-none text-white"
      aria-hidden
    >
      <div className="absolute inset-x-0 top-0 flex h-[12%] items-center justify-between border-b border-dashed border-warn bg-night/75 px-1.5 text-[8px] font-extrabold uppercase tracking-wide">
        <span className="flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-live" />
          {t("platforms.reframe.safeZones.live")}
        </span>
      </div>
      <div className="absolute bottom-[20%] right-0 flex h-[34%] w-[20%] flex-col items-center justify-evenly border-y border-l border-dashed border-warn bg-night/75">
        <Heart className="size-2.5" />
        <MessageCircle className="size-2.5" />
        <Share2 className="size-2.5" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex h-[20%] items-center border-t border-dashed border-warn bg-night/80 px-1.5 text-[8px] font-bold leading-tight text-white/95">
        {t("platforms.reframe.safeZones.bottom")}
      </div>
    </div>
  );
}
