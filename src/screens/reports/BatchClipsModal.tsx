import { OptionCheck } from "../../components/OptionCheck";
import { SmartCut } from "./SmartCut";
import { limits, preflight } from "../../lib/export/preflight";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  CheckCircle2,
  Film,
  FolderOpen,
  Scissors,
  Smartphone,
  X,
} from "lucide-react";
import { Modal } from "../../components/Modal";
import { Button } from "../../components/ui";
import {
  api,
  type BatchClipResult,
  type ClipExportFormat,
  type ClipProgressEvent,
} from "../../lib/api";
import {
  clipSelection,
  planMomentClips,
  REACTION_WINDOW,
  type Moment,
  type MomentKind,
} from "../../lib/export/moments";
import { useI18n, type MessageKey } from "../../lib/i18n";
import type { ReplayIndex } from "../../lib/replay";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { Reframe } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";

interface WindowPreset {
  id: "30-15" | "15-30" | "20-40" | "30-60";
  preMs: number;
  postMs: number;
}

const WINDOW_PRESETS: readonly WindowPreset[] = [
  { id: "30-15", ...REACTION_WINDOW },
  { id: "15-30", preMs: 15_000, postMs: 30_000 },
  { id: "20-40", preMs: 20_000, postMs: 40_000 },
  { id: "30-60", preMs: 30_000, postMs: 60_000 },
];

const KIND_KEY: Record<MomentKind, MessageKey> = {
  marker: "reports.moments.kind.marker",
  chat: "reports.moments.kind.chat",
  raid: "reports.moments.kind.raid",
  viewers: "reports.moments.kind.viewers",
  alert: "reports.moments.kind.alert",
};

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

export function BatchClipsModal({
  moments,
  replayIndex,
  onClose,
}: {
  moments: readonly Moment[];
  replayIndex: ReplayIndex;
  onClose: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const config = useStore((state) => state.config);
  const liveState = useStore((state) => state.snapshot.state);
  const isLive = liveState === "live" || liveState === "starting";

  const hasMarkers = moments.some((m) => m.kind === "marker");
  const hasSuggestions = moments.some((m) => m.kind === "chat");
  const [selected, setSelected] = useState(() => clipSelection(moments));
  const [chosenPreset, setPresetId] = useState<WindowPreset["id"] | null>(null);
  const [format, setFormat] = useState<ClipExportFormat>("copy");
  const [reframes, setReframes] = useState<Record<string, Reframe>>({});
  const [drafts, setDrafts] = useState<Record<string, Reframe>>({});
  const [review, setReview] = useState("");
  const editor = useRef<HTMLDivElement>(null);
  function edit(id: string, value?: Reframe) {
    setDrafts((prev) => {
      const next = { ...prev };
      if (value) next[id] = value;
      else delete next[id];
      return next;
    });
  }
  const batch = useRef({ offset: 0, total: 0, failed: 0 });
  const requested = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const [running, setRunning] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [progress, setProgress] = useState<ClipProgressEvent | null>(null);
  const [result, setResult] = useState<BatchClipResult | null>(null);

  useEffect(() => {
    const unsubscribe = api.subscribeClipsProgress((next) => {
      const { offset, total, failed } = batch.current;
      if (total)
        setProgress({
          ...next,
          total,
          done: next.done + offset,
          failed: failed + (next.failed ?? 0),
        });
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Reuse the configured portrait reframe (single or split camera + gameplay) when available.
  const verticalReframe = useMemo<Reframe | null>(() => {
    const targets = config?.targets ?? [];
    const withReframe =
      targets.find(
        (target) =>
          target.enabled &&
          target.encoding.preset &&
          target.encoding.preset.height > target.encoding.preset.width &&
          target.encoding.reframe,
      ) ?? targets.find((target) => target.encoding.reframe);
    return withReframe?.encoding.reframe ?? null;
  }, [config]);

  const selectedMoments = useMemo(
    () => moments.filter((_, idx) => selected.has(idx)),
    [moments, selected],
  );
  // Reactions arrive after the scene, including the platform's stream delay.
  const reactionsOnly =
    selectedMoments.length > 0 &&
    selectedMoments.every((m) => m.kind === "chat");
  const presetId = chosenPreset ?? (reactionsOnly ? "30-15" : "15-30");
  const preset =
    WINDOW_PRESETS.find((item) => item.id === presetId) ?? WINDOW_PRESETS[0];

  const planned = useMemo(
    () =>
      planMomentClips(selectedMoments, replayIndex, {
        preMs: preset.preMs,
        postMs: preset.postMs,
        mergeGapMs: 5_000,
        fallbackLabel: t("reports.moments.kind.marker"),
      }),
    [selectedMoments, replayIndex, preset.preMs, preset.postMs, t],
  );

  const pending =
    format === "vertical" ? planned.filter((c) => drafts[c.id]) : [];
  function resolvePending(apply: boolean) {
    if (apply)
      setReframes((prev) => ({
        ...prev,
        ...Object.fromEntries(pending.map((c) => [c.id, drafts[c.id]])),
      }));
    setDrafts((prev) => {
      const next = { ...prev };
      for (const clip of pending) delete next[clip.id];
      return next;
    });
  }
  const totalDurationMs = useMemo(
    () => planned.reduce((acc, clip) => acc + clip.durationMs, 0),
    [planned],
  );
  // Rough estimate: ~0.9 MB/s (~7.2 Mbps) for copy or ~1.0 MB/s (~8 Mbps) for 9:16 H.264.
  const approxMb = Math.max(
    1,
    Math.round((totalDurationMs / 1000) * (format === "vertical" ? 1.0 : 0.9)),
  );
  const plan = useMemo(() => preflight(planned), [planned]);
  const mergedCount = Math.max(0, selectedMoments.length - planned.length);
  const isSplitReframe = verticalReframe?.layout === "split";

  const toggleIndex = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(moments.map((_, idx) => idx)));
  };

  const selectNone = () => {
    setSelected(new Set());
  };

  const startExport = async (retry = false) => {
    if (
      running ||
      preparing ||
      !planned.length ||
      plan.invalid ||
      pending.length
    )
      return;
    if (format === "vertical" && isLive) {
      toast.error(t("reports.clips.liveBlocked"));
      return;
    }
    const tasks = retry
      ? planned.filter((c) => result?.failures?.some((f) => f.slug === c.slug))
      : planned;
    if (!tasks.length) return;
    const saved = retry && result ? [...result.saved] : [];
    const failures: NonNullable<BatchClipResult["failures"]> = [];
    let dir = "";
    let offset = 0;
    requested.current = false;
    setPreparing(true);
    try {
      dir = (retry ? result?.dir : await api.recordPickDir()) ?? "";
      if (!dir) return;
      const required = preflight(tasks).required;
      const { freeBytes, ok } = await api.recordCheckDir(dir);
      if (!ok) {
        toast.error(t("reports.clips.invalidFolder"));
        return;
      }
      if (freeBytes != null && freeBytes < required) {
        toast.error(
          t("reports.clips.needMore", {
            mb: fmt.num(Math.ceil((required - freeBytes) / 1e6)),
          }),
        );
        return;
      }
      setPreparing(false);
      setRunning(true);
      setCancelling(false);
      setResult(null);
      setProgress({ done: 0, total: tasks.length, currentName: "" });
      let cancelled = false;
      while (offset < tasks.length && !requested.current) {
        const clips = tasks.slice(offset, offset + limits.maxClips);
        batch.current = {
          offset,
          total: tasks.length,
          failed: failures.length,
        };
        const res = await api.exportClipsBatch(
          dir,
          clips.map(({ id, slug, slices }) => ({
            slug,
            slices,
            reframe: format === "vertical" ? reframes[id] : undefined,
          })),
          format,
          format === "vertical" ? verticalReframe : null,
        );
        saved.push(...res.saved);
        failures.push(...(res.failures ?? []));
        offset += clips.length;
        if (res.cancelled) {
          cancelled = true;
          break;
        }
      }
      cancelled ||= offset < tasks.length;
      setResult({ dir, saved, failures, failed: failures.length, cancelled });
      if (cancelled)
        toast.info(tp("reports.clips.result.cancelled", saved.length));
      else if (failures.length)
        toast.error(
          t("reports.clips.result.partial", {
            saved: saved.length,
            failed: failures.length,
          }),
        );
      else toast.success(tp("reports.clips.result.done", saved.length));
    } catch (error) {
      if (dir && (offset > 0 || retry)) {
        failures.push(
          ...tasks
            .slice(offset)
            .map((c) => ({ slug: c.slug, reason: errMsg(error) })),
        );
        setResult({
          dir,
          saved,
          failures,
          failed: failures.length,
          cancelled: false,
        });
      }
      toast.error(errMsg(error));
    } finally {
      batch.current = { offset: 0, total: 0, failed: 0 };
      setPreparing(false);
      setRunning(false);
      setCancelling(false);
    }
  };

  const cancelExport = async () => {
    if (!running || cancelling) return;
    requested.current = true;
    setCancelling(true);
    try {
      await api.cancelClipsBatch();
    } catch (error) {
      requested.current = false;
      setCancelling(false);
      toast.error(errMsg(error));
    }
  };

  const openFolder = async () => {
    try {
      await api.openClipsExportFolder();
    } catch (error) {
      toast.error(errMsg(error));
    }
  };

  const handleClose = () => {
    if (running || preparing) return;
    onClose();
  };

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0;

  return (
    <Modal
      title={t("reports.clips.modal.title")}
      onClose={handleClose}
      className="max-w-2xl rounded-xl bg-surface p-5 sm:p-6 pop"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-xl">
            <Film className="size-5 text-brass" aria-hidden />
            {t("reports.clips.modal.title")}
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            {t("reports.clips.modal.subtitle")}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={running || preparing}
          onClick={handleClose}
          aria-label={t("encoding.close")}
          title={t("encoding.close")}
        >
          <X className="size-4" />
        </Button>
      </div>

      {result ? (
        <div className="rounded-lg border border-border-soft bg-surface-2/70 p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className={cn(
                "mt-0.5 size-5 shrink-0",
                result.failed || result.cancelled ? "text-brass" : "text-ok",
              )}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">
                {result.cancelled
                  ? tp("reports.clips.result.cancelled", result.saved.length)
                  : result.failed > 0
                    ? t("reports.clips.result.partial", {
                        saved: result.saved.length,
                        failed: result.failed,
                      })
                    : tp("reports.clips.result.done", result.saved.length)}
              </p>
              <p className="mt-1 truncate text-xs text-ink-muted">
                {result.dir}
              </p>
            </div>
          </div>
          {!!result.failures?.length && (
            <ul className="mt-3 max-h-44 overflow-y-auto text-sm" role="status">
              {result.failures.map((f) => (
                <li className="break-words" key={f.slug}>
                  <b>{f.slug}</b> · {f.reason}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {!!result.failures?.length && (
              <Button
                size="sm"
                variant="primary"
                loading={preparing}
                disabled={preparing}
                onClick={() => void startExport(true)}
              >
                {t("reports.clips.retry", { count: result.failures.length })}
              </Button>
            )}
            {result.saved.length > 0 ? (
              <Button
                size="sm"
                variant="primary"
                onClick={() => void openFolder()}
              >
                <FolderOpen className="size-4" />
                {t("reports.clips.openFolder")}
              </Button>
            ) : null}
            <Button size="sm" variant="subtle" onClick={() => setResult(null)}>
              {t("reports.clips.exportMore")}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleClose}>
              {t("encoding.close")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">
                {t("reports.clips.select.heading", {
                  selected: selectedMoments.length,
                  total: moments.length,
                })}
              </span>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {hasMarkers ? (
                  <button
                    type="button"
                    disabled={running}
                    onClick={() =>
                      setSelected(clipSelection(moments, "marker"))
                    }
                    className="rounded px-2 py-0.5 font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                  >
                    {t("reports.clips.select.markers")}
                  </button>
                ) : null}
                {hasSuggestions && moments.some((m) => m.kind !== "chat") ? (
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => setSelected(clipSelection(moments, "chat"))}
                    className="rounded px-2 py-0.5 font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                  >
                    {t("reports.clips.select.suggestions")}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={running}
                  onClick={selectAll}
                  className="rounded px-2 py-0.5 font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                >
                  {t("reports.clips.select.all")}
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={selectNone}
                  className="rounded px-2 py-0.5 font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                >
                  {t("reports.clips.select.none")}
                </button>
              </div>
            </div>

            {!hasMarkers && !hasSuggestions ? (
              <p className="mb-2 text-xs text-ink-muted">
                {t("reports.clips.select.noReaction")}
              </p>
            ) : null}
            <div className="max-h-48 divide-y divide-border-soft overflow-y-auto rounded-lg border border-border-soft bg-surface-2/50">
              {moments.map((moment, idx) => {
                const checked = selected.has(idx);
                return (
                  <OptionCheck
                    key={idx}
                    className="mt-0 rounded-none text-left hover:bg-surface-3"
                    disabled={running}
                    checked={checked}
                    onToggle={() => toggleIndex(idx)}
                    title={
                      formatClock(moment.ms) +
                      " · " +
                      (moment.label || t(KIND_KEY[moment.kind]))
                    }
                    desc={" · " + t(KIND_KEY[moment.kind])}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-faint">
                {t("reports.clips.window.label")}
              </span>
              <div className="flex flex-col gap-1.5">
                {WINDOW_PRESETS.map((item) => {
                  const active = item.id === presetId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={running}
                      aria-pressed={active}
                      onClick={() => setPresetId(item.id)}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-xs font-bold transition-colors disabled:opacity-50",
                        active
                          ? "border-brass bg-brass/12 text-ink"
                          : "border-border-soft bg-surface-2/60 text-ink-muted hover:border-border hover:text-ink",
                      )}
                    >
                      {t("reports.clips.window.option", {
                        pre: item.preMs / 1000,
                        post: item.postMs / 1000,
                      })}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-faint">
                {t("reports.clips.format.label")}
              </span>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  disabled={running}
                  aria-pressed={format === "copy"}
                  onClick={() => setFormat("copy")}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors disabled:opacity-50",
                    format === "copy"
                      ? "border-brass bg-brass/12 text-ink"
                      : "border-border-soft bg-surface-2/60 text-ink-muted hover:border-border hover:text-ink",
                  )}
                >
                  <Scissors
                    className="mt-0.5 size-4 shrink-0 text-brass"
                    aria-hidden
                  />
                  <span>
                    <span className="block text-xs font-bold">
                      {t("reports.clips.format.copy.title")}
                    </span>
                    <span className="mt-0.5 block text-[11px] font-normal text-ink-muted">
                      {t("reports.clips.format.copy.desc")}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  disabled={running || isLive}
                  aria-pressed={format === "vertical"}
                  onClick={() => setFormat("vertical")}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors disabled:opacity-50",
                    format === "vertical"
                      ? "border-brass bg-brass/12 text-ink"
                      : "border-border-soft bg-surface-2/60 text-ink-muted hover:border-border hover:text-ink",
                  )}
                >
                  <Smartphone
                    className="mt-0.5 size-4 shrink-0 text-brass"
                    aria-hidden
                  />
                  <span>
                    <span className="block text-xs font-bold">
                      {t("reports.clips.format.vertical.title")}
                    </span>
                    <span className="mt-0.5 block text-[11px] font-normal text-ink-muted">
                      {isLive
                        ? t("reports.clips.liveBlocked")
                        : isSplitReframe
                          ? t("reports.clips.format.vertical.splitDesc")
                          : t("reports.clips.format.vertical.desc")}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          {format === "vertical" &&
            planned.length > 0 &&
            !isLive &&
            !preparing &&
            !running && (
              <div ref={editor} tabIndex={-1}>
                <SmartCut
                  selected={review}
                  select={setReview}
                  drafts={drafts}
                  edit={edit}
                  clips={planned}
                  applied={reframes}
                  update={(id, r) => {
                    edit(id);
                    setReframes((prev) => {
                      const next = { ...prev };
                      if (r) next[id] = r;
                      else delete next[id];
                      return next;
                    });
                  }}
                />
              </div>
            )}
          <div className="space-y-2.5 rounded-lg border border-border-soft bg-surface-2/60 px-3.5 py-2.5 text-xs text-ink-muted">
            {planned.length > 0 && replayIndex.totalMs > 0 ? (
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold uppercase tracking-wide text-ink-faint">
                    {t("reports.clips.timeline.label", {
                      dur: formatClock(replayIndex.totalMs),
                    })}
                  </span>
                  <span className="flex items-center gap-3 text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="inline-block size-2 rounded-[2px] bg-brass"
                        aria-hidden
                      />
                      {t("reports.clips.timeline.single")}
                    </span>
                    {mergedCount > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="inline-block size-2 rounded-[2px] bg-tomato"
                          aria-hidden
                        />
                        {t("reports.clips.timeline.merged")}
                      </span>
                    ) : null}
                  </span>
                </div>
                <div
                  className="relative h-5 w-full overflow-hidden rounded border border-border bg-surface"
                  role="img"
                  aria-label={t("reports.clips.timeline.label", {
                    dur: formatClock(replayIndex.totalMs),
                  })}
                >
                  {planned.map((clip) => {
                    const leftPct = Math.max(
                      0,
                      Math.min(
                        98,
                        (clip.startGlobalMs / replayIndex.totalMs) * 100,
                      ),
                    );
                    const widthPct = Math.max(
                      1.8,
                      Math.min(
                        100 - leftPct,
                        (clip.durationMs / replayIndex.totalMs) * 100,
                      ),
                    );
                    const merged = clip.momentCount > 1;
                    return (
                      <span
                        key={clip.id}
                        title={`${clip.label} (${formatClock(clip.startGlobalMs)}–${formatClock(clip.endGlobalMs)})`}
                        className={cn(
                          "absolute inset-y-1 rounded-[2px] transition-[left,width] duration-150",
                          merged ? "bg-tomato" : "bg-brass",
                        )}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}

            {planned.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink">
                  {tp("reports.clips.summary.count", planned.length)}
                  {mergedCount > 0
                    ? ` · ${tp("reports.clips.summary.merged", mergedCount)}`
                    : null}
                </span>
                <span className="tabular-nums">
                  {t("reports.clips.summary.estimate", {
                    dur: formatClock(totalDurationMs),
                    mb: fmt.num(approxMb),
                    free: fmt.num(Math.ceil(plan.required / 1e6)),
                  })}
                </span>
              </div>
            ) : (
              <span>{t("reports.clips.summary.empty")}</span>
            )}
          </div>

          {plan.invalid && (
            <p role="alert" className="text-sm text-bad">
              {t("reports.clips.invalid", {
                name: plan.invalid.slug,
                max: limits.maxParts,
              })}
            </p>
          )}
          {running && progress ? (
            <div className="space-y-2 rounded-lg border border-border-soft bg-surface-2 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-ink">
                  {t("reports.clips.progress.working", {
                    done: progress.done,
                    total: progress.total,
                    active: progress.active ?? 0,
                    failed: progress.failed ?? 0,
                  })}
                </span>
                <span className="shrink-0 font-mono tabular-nums text-ink-muted">
                  {pct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={t("reports.clips.progress.working", {
                  done: progress.done,
                  total: progress.total,
                  active: progress.active ?? 0,
                  failed: progress.failed ?? 0,
                })}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                className="h-2 overflow-hidden rounded-full bg-surface-3"
              >
                <div
                  className="h-full bg-brass transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface py-2">
            {!running && planned.length > 0 && (
              <div className="mr-auto flex flex-col text-xs text-ink-muted">
                <strong className="text-sm text-ink">
                  {tp("reports.list.moments", selectedMoments.length)} →{" "}
                  {tp("cut.files", planned.length)}
                </strong>
                <span>
                  {t(
                    format === "vertical"
                      ? "reports.clips.format.vertical.title"
                      : "reports.clips.format.copy.title",
                  )}{" "}
                  · {formatClock(totalDurationMs)}
                  {mergedCount > 0 &&
                    " · " + tp("reports.clips.summary.merged", mergedCount)}
                </span>
              </div>
            )}
            {pending.length > 0 && !isLive ? (
              <>
                <div className="min-w-0 text-xs text-warn">
                  <b>{t("cut.pending", { n: pending.length })}</b>
                  <div className="max-h-12 overflow-y-auto wrap-anywhere">
                    {pending.map((c) => c.slug).join(" · ")}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => resolvePending(false)}
                >
                  {t("cut.discard")}
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setReview(pending[0].id);
                    editor.current?.focus();
                    editor.current?.scrollIntoView({ block: "start" });
                  }}
                >
                  {t("cut.review")}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => resolvePending(true)}
                >
                  {t("cut.applyAll")}
                </Button>
              </>
            ) : running ? (
              <Button
                size="sm"
                variant="outline"
                disabled={cancelling}
                onClick={() => void cancelExport()}
              >
                {cancelling
                  ? t("reports.clips.cancelling")
                  : t("reports.clips.cancel")}
              </Button>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={handleClose}>
                  {t("encoding.close")}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={preparing}
                  disabled={
                    preparing ||
                    !planned.length ||
                    !!plan.invalid ||
                    (format === "vertical" && isLive)
                  }
                  onClick={() => void startExport()}
                >
                  <Film className="size-4" />
                  {plan.batches > 1
                    ? t("reports.clips.split", { count: plan.batches })
                    : t("reports.clips.start")}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
