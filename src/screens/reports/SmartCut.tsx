import { useEffect, useRef, useState } from "react";
import { Check, ScanFace, RotateCcw, X } from "lucide-react";
import { Select } from "../../components/Select";
import { Slider } from "../../components/Slider";
import { Button } from "../../components/ui";
import type { PlannedMomentClip } from "../../lib/export/moments";
import type { CropBox, Reframe } from "../../lib/types";
import { useI18n } from "../../lib/i18n";
import { DEFAULT_SPLIT_TOP, splitHeights } from "../../lib/reframe";
import { analyzeClip } from "../../lib/smartCut";

type Result = Awaited<ReturnType<typeof analyzeClip>>;
const centeredBox: CropBox = { x: 0.5, y: 0.5, zoom: 1 };
const coordinates = Object.keys(centeredBox) as (keyof CropBox)[];
const center: Reframe = { ...centeredBox, layout: "single" };

function region(box: CropBox, height: number, aspect: number) {
  const ar = 1080 / height;
  const h = Math.min(box.zoom, aspect / ar),
    w = (h * ar) / aspect;
  const left = box.x * (1 - w),
    top = box.y * (1 - h);
  return {
    marker: {
      width: w * 100 + "%",
      height: h * 100 + "%",
      left: left * 100 + "%",
      top: top * 100 + "%",
    },
    preview: {
      height: height / 19.2 + "%",
      backgroundSize: 100 / w + "% " + 100 / h + "%",
      backgroundPosition: box.x * 100 + "% " + box.y * 100 + "%",
    },
  };
}

export function SmartCut({
  clips,
  applied,
  update,
  drafts,
  edit,
  selected,
  select,
}: {
  selected: string;
  select: (id: string) => void;
  drafts: Record<string, Reframe>;
  edit: (id: string, draft?: Reframe) => void;
  clips: PlannedMomentClip[];
  applied: Record<string, Reframe>;
  update: (id: string, r?: Reframe) => void;
}) {
  const { t } = useI18n();
  const [cache, cacheResult] = useState<Map<string, Result>>(() => new Map());
  const clip = clips.find((c) => c.id === selected) ?? clips[0];
  return (
    <div className="space-y-3 rounded-lg border border-brass/40 bg-surface-2/50 p-3">
      {clips.length > 1 && (
        <Select
          aria-label={t("cut.clip")}
          size="sm"
          value={clip.id}
          onChange={select}
          options={clips.map((c) => ({
            value: c.id,
            label:
              t(
                drafts[c.id]
                  ? "cut.changed"
                  : applied[c.id]
                    ? "cut.applied"
                    : "cut.default",
              ) +
              " · " +
              c.slug,
          }))}
        />
      )}
      <CutEditor
        key={clip.id}
        clip={clip}
        saved={applied[clip.id]}
        pending={drafts[clip.id]}
        onChange={(r) => edit(clip.id, r)}
        result={cache.get(clip.id)}
        setResult={(next) =>
          cacheResult(
            (prev) =>
              new Map([
                ...Array.from(prev)
                  .filter(([id]) => id !== clip.id)
                  .slice(-3),
                [clip.id, next],
              ]),
          )
        }
        onApply={(r) => update(clip.id, r)}
      />
    </div>
  );
}

function CutEditor({
  clip,
  saved,
  pending,
  onChange,
  result,
  setResult,
  onApply,
}: {
  clip: PlannedMomentClip;
  saved?: Reframe;
  onApply: (r?: Reframe) => void;
  pending?: Reframe;
  onChange: (r?: Reframe) => void;
  result?: Result;
  setResult: (result: Result) => void;
}) {
  const { t } = useI18n();
  const draft = pending ?? saved ?? center;
  function setDraft(value: Reframe | ((r: Reframe) => Reframe)) {
    onChange(typeof value === "function" ? value(draft) : value);
  }
  const [error, setError] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [camera, setCamera] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function scan() {
    controller.current?.abort();
    const token = new AbortController();
    controller.current = token;
    setError(false);
    setProgress(0);
    try {
      const answer = await analyzeClip(clip.slices, token.signal, (n) => {
        if (!token.signal.aborted) setProgress(n);
      });
      if (token.signal.aborted) return;
      setResult(answer);
      if (!pending && !saved) setDraft(answer.proposal ?? center);
      setCamera(false);
    } catch {
      if (!token.signal.aborted) setError(true);
    } finally {
      if (!token.signal.aborted) setProgress(null);
    }
  }
  const split = draft.layout === "split";
  const top = draft.top ?? DEFAULT_SPLIT_TOP;
  const heights = splitHeights(1920, draft.splitRatio ?? 0.4)!;
  const editing = split && camera ? top : draft;
  function change(patch: Partial<CropBox>) {
    setDraft((prev) =>
      split && camera
        ? { ...prev, top: { ...top, ...patch } }
        : { ...prev, ...patch },
    );
  }
  const parts = result
    ? split
      ? [
          region(top, heights[0], result.aspect),
          region(draft, heights[1], result.aspect),
        ]
      : [region(draft, 1920, result.aspect)]
    : [];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ScanFace className="size-4 text-brass" />
        <strong className="text-sm">{t("cut.title")}</strong>
        <span
          className={
            pending
              ? "text-xs font-bold text-warn"
              : saved
                ? "text-xs font-bold text-ok"
                : "text-xs font-bold text-ink-muted"
          }
        >
          {t(pending ? "cut.changed" : saved ? "cut.applied" : "cut.default")}
        </span>
        <div className="ml-auto flex gap-1">
          {saved && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onApply();
                onChange();
              }}
            >
              <RotateCcw className="size-3.5" />
              {t("cut.reset")}
            </Button>
          )}
          {progress !== null ? (
            <Button
              variant="subtle"
              size="sm"
              onClick={() => {
                controller.current?.abort();
                setProgress(null);
              }}
            >
              <X className="size-4" />
              {t("cut.scanning", { n: progress })}
            </Button>
          ) : (
            !result && (
              <Button variant="subtle" size="sm" onClick={() => void scan()}>
                {t("cut.find")}
              </Button>
            )
          )}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-warn">
          {t("cut.error")}
        </p>
      ) : !result ? (
        <p className="text-xs text-ink-muted">{t("cut.hint")}</p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(80px,30%)] gap-3">
            <div className="space-y-2">
              <div
                className="relative overflow-hidden rounded-md bg-black bg-cover"
                style={{
                  aspectRatio: result.aspect,
                  backgroundImage: `url("${result.frame}")`,
                }}
                role="img"
                aria-label={t("cut.frame")}
              >
                {parts.map(({ marker }, i) => (
                  <div
                    key={i}
                    style={marker}
                    className={
                      "absolute border-2 " +
                      (split && !i ? "border-brass" : "border-white")
                    }
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                <Button
                  variant={!split ? "primary" : "subtle"}
                  size="sm"
                  onClick={() => {
                    setCamera(false);
                    setDraft(center);
                  }}
                >
                  {t("cut.center")}
                </Button>
                <Button
                  variant={split ? "primary" : "subtle"}
                  size="sm"
                  onClick={() => {
                    setCamera(false);
                    setDraft(
                      result.proposal ?? {
                        ...center,
                        layout: "split",
                        splitRatio: 0.4,
                        top: DEFAULT_SPLIT_TOP,
                      },
                    );
                  }}
                >
                  {t("cut.split")}
                </Button>
              </div>
            </div>
            <div
              role="img"
              aria-label={t("cut.preview")}
              className="aspect-[9/16] w-full self-start overflow-hidden rounded-md bg-black"
            >
              {parts.map(({ preview }, i) => (
                <div
                  key={i}
                  style={{
                    ...preview,
                    backgroundImage: `url("${result.frame}")`,
                  }}
                />
              ))}
            </div>
          </div>
          <p className="text-xs text-ink-muted">
            {t(result.proposal ? "cut.found" : "cut.noFace")}
          </p>
          <div className="flex flex-wrap gap-2">
            {split && (
              <>
                <Button
                  size="sm"
                  variant={!camera ? "subtle" : "ghost"}
                  aria-pressed={!camera}
                  onClick={() => setCamera(false)}
                >
                  {t("cut.main")}
                </Button>
                <Button
                  size="sm"
                  variant={camera ? "subtle" : "ghost"}
                  aria-pressed={camera}
                  onClick={() => setCamera(true)}
                >
                  {t("cut.camera")}
                </Button>
              </>
            )}
            <Button
              size="sm"
              className="ml-auto"
              variant="primary"
              disabled={!pending}
              onClick={() => onApply(draft)}
            >
              <Check className="size-4" />
              {t("cut.apply")}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {coordinates.map((k) => (
              <div key={k} className="text-xs text-ink-muted">
                {t(`cut.${k}`)}
                <Slider
                  aria-label={t(`cut.${k}`)}
                  value={Math.round(editing[k] * 100)}
                  min={k === "zoom" ? (split && camera ? 10 : 25) : 0}
                  max={100}
                  suffix="%"
                  onChange={(v) => change({ [k]: v / 100 })}
                />
              </div>
            ))}
            {split && (
              <div className="text-xs text-ink-muted">
                {t("cut.height")}
                <Slider
                  aria-label={t("cut.height")}
                  value={Math.round((draft.splitRatio ?? 0.4) * 100)}
                  min={25}
                  max={50}
                  suffix="%"
                  onChange={(v) => setDraft({ ...draft, splitRatio: v / 100 })}
                />
              </div>
            )}
          </div>
          {pending && (
            <p className="text-xs font-bold text-warn">{t("cut.unsaved")}</p>
          )}
        </>
      )}
    </>
  );
}
