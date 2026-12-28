import type { ReactNode } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
import {
  HEFTS,
  ModePicker,
  modeTitleKey,
  noteText,
} from "../../components/QualityModes";
import { Popup } from "../../components/Popup";
import { Hint, IconButton, PlatformGlyph } from "../../components/ui";
import { bold, useI18n, type MessageKey } from "../../lib/i18n";
import {
  MODES,
  behind,
  heftOf,
  type Cell,
  type Comparison,
  type Level,
  type QualitySource,
  type Row,
} from "../../lib/quality";
import { useStore } from "../../lib/store";
import type { EncodingMode, Target } from "../../lib/types";
import { useEncoder } from "../../lib/useEncoder";
import { cn } from "../../lib/utils";
import {
  CARDS,
  CODECS,
  maxText,
  namesOf,
  signalText,
  uploadText,
} from "./words";

const GRID = "grid grid-cols-[164px_repeat(3,minmax(0,1fr))]";

const DOES: Record<EncodingMode, MessageKey> = {
  passthrough: "encoding.mode.passthrough.does",
  hybrid: "encoding.mode.hybrid.does",
  "per-platform": "encoding.mode.perPlatform.does",
};

const LINK =
  "min-h-8 shrink-0 rounded px-1.5 font-bold text-brass-text hover:underline";

const LEVELS: Record<Level, MessageKey> = {
  1: "encoding.picture.level1",
  2: "encoding.picture.level2",
  3: "encoding.picture.level3",
};

function Line({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div role="row" className={cn(GRID, "border-t border-border-soft")}>
      <div
        role="rowheader"
        className="flex min-w-0 flex-col justify-center py-2 pl-4 font-semibold leading-tight"
      >
        {head}
      </div>
      {children}
    </div>
  );
}

function Column({
  picked,
  className,
  children,
}: {
  picked: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="cell"
      className={cn(
        "flex min-h-13 min-w-0 items-center gap-2.5 px-4 py-2 leading-tight",
        picked && "bg-surface-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Block({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div role="row" className="border-t border-border-soft">
      <div
        role="cell"
        aria-colspan={4}
        className="flex items-center justify-between gap-4 px-4 pb-1 pt-3"
      >
        <h3 className="flex shrink-0 items-center gap-1.5 text-base">
          {title}
        </h3>
        {children}
      </div>
    </div>
  );
}

function Steps({ level, quiet }: { level: Level; quiet: boolean }) {
  return (
    <span className="flex shrink-0 items-end gap-[3px]" aria-hidden>
      {[7, 11, 15].map((height, at) => (
        <span
          key={height}
          className={cn(
            "w-[5px] rounded-[1px]",
            at >= level
              ? "bg-surface-3"
              : quiet
                ? "bg-ink-faint"
                : "bg-brass-text",
          )}
          style={{ height }}
        />
      ))}
    </span>
  );
}

function Who({ targets }: { targets: Target[] }) {
  const { t } = useI18n();
  const names = namesOf(targets, t).join(", ");
  const stacked = targets.length > 1 && names.length > 14;
  return (
    <span
      className={cn(
        "flex min-w-0 pr-2",
        stacked ? "flex-col gap-1.5" : "items-center gap-2",
      )}
    >
      <span className="flex shrink-0 flex-wrap gap-1 [&>*]:shadow-none!">
        {targets.map((one) => (
          <PlatformGlyph key={one.id} id={one.platformId} size={20} />
        ))}
      </span>
      <span
        className={cn(
          "line-clamp-2 min-w-0 wrap-anywhere",
          stacked && "text-xs text-ink-muted",
        )}
      >
        {names}
      </span>
    </span>
  );
}

function PictureCell({ cell, quiet }: { cell: Cell; quiet: boolean }) {
  const { t, fmt } = useI18n();
  const app = useEncoder().name;
  const { arrival, level, shrunk } = cell;
  const { trouble, upright, atBest, action, score } = arrival;
  if (trouble)
    return (
      <>
        <TriangleAlert className="size-4 shrink-0 text-bad" aria-hidden />
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold text-bad">
            {trouble.kind === "sideways"
              ? t(
                  trouble.sure
                    ? "encoding.picture.sideways"
                    : "encoding.picture.maybeSideways",
                )
              : t(
                  trouble.kind === "stretched"
                    ? "encoding.picture.stretched"
                    : "encoding.picture.refused",
                )}
          </span>
          {trouble.kind === "codec" ? (
            <span className="text-xs text-ink-muted">
              {t("encoding.picture.noCodec", { codec: CODECS[trouble.codec] })}
            </span>
          ) : (
            "max" in trouble && (
              <span className="text-xs text-ink-muted">
                {t("encoding.picture.over", { max: maxText(trouble, fmt) })}
              </span>
            )
          )}
        </span>
      </>
    );
  const worse = behind(cell);
  // Each one stays whole when they take two lines.
  const details = [
    upright && t("encoding.picture.upright"),
    shrunk && `${shrunk.height}p, ${shrunk.fps} fps`,
    worse &&
      t(worse === "lot" ? "encoding.picture.lot" : "encoding.picture.little"),
    atBest && score !== null && t("encoding.picture.atBest"),
  ].flatMap((one) => (one ? one.replaceAll(" ", "\u00a0") : []));
  return (
    <>
      {level && <Steps level={level} quiet={quiet} />}
      <span className="flex min-w-0 flex-col">
        <span>
          {level
            ? t(LEVELS[level])
            : action === "copy"
              ? t("encoding.picture.asSent", { app })
              : t("encoding.picture.unscored")}
        </span>
        {details.length > 0 && (
          <span className="text-xs font-medium text-ink-muted">
            {details.join(" · ")}
          </span>
        )}
      </span>
    </>
  );
}

function PictureRow({ row, mode }: { row: Row; mode: EncodingMode }) {
  return (
    <Line head={<Who targets={row.targets} />}>
      {MODES.map((one) => (
        <Column
          key={one}
          picked={one === mode}
          className={cn(
            "pr-2",
            row.same ? "text-ink-muted" : one === mode && "font-semibold",
          )}
        >
          <PictureCell cell={row.cells[one]} quiet={row.same} />
        </Column>
      ))}
    </Line>
  );
}

/** Platforms that are on and would stay out of the live, because something is still missing there. */
function LeftOut({ targets }: { targets: Target[] }) {
  const { t } = useI18n();
  const connect = () => {
    const { requestNavigate } = useStore.getState();
    useStore.setState({ targetFocus: targets[0].id });
    requestNavigate("platforms");
  };
  return (
    <Line head={<Who targets={targets} />}>
      <div
        role="cell"
        aria-colspan={3}
        className="col-span-3 flex min-h-13 items-center gap-2 px-4 py-2 text-ink-muted"
      >
        {t("encoding.table.pending")}
        <button type="button" onClick={connect} className={LINK}>
          {t("chat.action.connect")}
        </button>
      </div>
    </Line>
  );
}

function Cost({
  share,
  tone,
  value,
  detail,
  picked,
}: {
  /** From 0 to 1; without it there is nothing to compare with, so no bar. */
  share: number | null;
  tone: "ok" | "warn" | "bad";
  value: string;
  detail?: string;
  picked: boolean;
}) {
  return (
    <Column picked={picked} className="gap-2 pr-2">
      {share !== null && (
        <span
          aria-hidden
          className="h-2.5 w-10 shrink-0 overflow-hidden rounded-[3px] bg-surface-3"
        >
          <span
            className={cn(
              "block h-full rounded-[3px]",
              { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" }[tone],
            )}
            style={{ width: `${Math.min(1, share) * 100}%` }}
          />
        </span>
      )}
      <span className="flex min-w-0 flex-col">
        <span
          className={cn(
            "tabular-nums",
            tone === "bad" ? "text-bad" : !picked && "text-ink-muted",
            (picked || tone === "bad") && "font-semibold",
          )}
        >
          {value}
        </span>
        {detail && (
          <span
            className={cn(
              "text-xs",
              tone === "bad"
                ? "text-bad"
                : tone === "warn"
                  ? "text-warn"
                  : "text-ink-muted",
            )}
          >
            {detail}
          </span>
        )}
      </span>
    </Column>
  );
}

/** What OBS sends, which is where the ratings come from, or what is missing for one. */
function Signal({ comparison }: { comparison: Comparison }) {
  const { t, fmt } = useI18n();
  const encoder = useEncoder();
  const stream = useStore((s) => s.obsStream);
  const noCard = useStore((s) => s.encodersError && s.encoders.length === 0);
  const refreshEncoders = useStore((s) => s.refreshEncoders);
  if (noCard)
    return (
      <div className="flex min-w-0 items-center gap-1 text-xs text-ink-muted">
        <p className="min-w-0">{t("encoding.source.noCard")}</p>
        <button
          type="button"
          onClick={() => void refreshEncoders()}
          className={LINK}
        >
          {t("golive.error.retry")}
        </button>
      </div>
    );
  const counted = MODES.map((mode) => comparison.plans[mode].assumedKbps).find(
    (kbps) => kbps !== null,
  );
  if (!counted)
    return encoder.app === "obs" && stream ? (
      <p className="min-w-0 truncate text-xs text-ink-faint">
        {t("encoding.source.known", {
          app: encoder.name,
          signal: signalText(stream, fmt),
        })}
      </p>
    ) : null;
  return (
    <div className="flex min-w-0 items-center gap-1 text-xs text-ink-muted">
      <p className="min-w-0">
        {t("encoding.source.unknown", {
          app: encoder.name,
          bitrate: fmt.bitrate(counted),
        })}
      </p>
      <Popup
        label={t("encoding.source.how")}
        className="w-72 p-4 text-sm leading-relaxed"
        trigger={(props) => (
          <button type="button" {...props} className={LINK}>
            {t("encoding.source.how")}
          </button>
        )}
      >
        <p>
          {bold(
            t,
            encoder.app === "obs"
              ? "encoding.source.how.obs"
              : "encoding.source.how.other",
            { app: encoder.name },
          )}
        </p>
      </Popup>
    </div>
  );
}

function Upload({
  measuring,
  onMeasure,
}: {
  measuring: boolean;
  onMeasure: () => void;
}) {
  const { t, fmt } = useI18n();
  const uploadMbps = useStore((s) => s.uploadMbps);
  // Measuring takes bandwidth from a stream that is on.
  const onAir = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  if (uploadMbps === null)
    return onAir ? null : (
      <button
        type="button"
        onClick={onMeasure}
        disabled={measuring}
        className="-my-1 min-h-8 self-start text-xs font-bold text-brass-text hover:underline disabled:opacity-60"
      >
        {t(
          measuring
            ? "encoding.upload.measuring"
            : "encoding.upload.measureNow",
        )}
      </button>
    );
  return (
    <span className="flex items-center text-xs font-medium text-ink-muted">
      {t("encoding.internet.have", { speed: uploadText(uploadMbps, fmt) })}
      {!onAir && (
        <IconButton
          label={t(
            measuring
              ? "encoding.upload.measuring"
              : "encoding.upload.measureAgain",
          )}
          disabled={measuring}
          onClick={onMeasure}
          className="-my-1.5 size-8"
        >
          <RotateCw
            className={cn("size-3.5", measuring && "animate-spin")}
            aria-hidden
          />
        </IconButton>
      )}
    </span>
  );
}

/** The three modes side by side: picking one is clicking its header. */
export function QualityTable({
  mode,
  left,
  comparison,
  source,
  ready,
  measuring,
  onMeasure,
}: {
  mode: EncodingMode;
  left: Target[];
  comparison: Comparison;
  source: QualitySource;
  ready: boolean;
  measuring: boolean;
  onMeasure: () => void;
}) {
  const i18n = useI18n();
  const { t, fmt } = i18n;
  const uploadMbps = useStore((s) => s.uploadMbps);
  const unmeasured = [source.obsEncoder, source.autoEncoder].find(
    (kind) => kind && kind !== "nvenc" && CARDS[kind],
  );
  const { plans, rows, notes } = comparison;
  const some = rows.length > 0;
  return (
    <div className="rounded-lg bg-surface text-sm" aria-busy={!ready}>
      <div className={GRID}>
        <span />
        <ModePicker
          className="col-span-3 grid grid-cols-3"
          option={(picked) =>
            cn(
              "flex min-h-18 flex-col items-start justify-center px-4 py-2 last:rounded-tr-lg",
              picked
                ? "bg-brass text-brass-ink"
                : "text-ink-muted hover:bg-surface-2 hover:text-ink",
            )
          }
        >
          {(one, picked) => (
            <>
              <span className="font-display text-[19px] font-extrabold leading-tight">
                {t(modeTitleKey(one))}
              </span>
              {ready && some && (
                <span
                  className={cn(
                    "text-xs font-semibold leading-tight",
                    picked ? "text-brass-ink/80" : "text-ink-faint",
                  )}
                >
                  {noteText(notes[one], i18n)}
                </span>
              )}
            </>
          )}
        </ModePicker>
      </div>

      <div role="table" aria-label={t("encoding.table.label")}>
        <div role="row" className="sr-only">
          <span role="columnheader">{t("encoding.table.label")}</span>
          {MODES.map((one) => (
            <span key={one} role="columnheader">
              {t(modeTitleKey(one))}
            </span>
          ))}
        </div>
        <div role="rowgroup">
          <Line head={t("encoding.table.what")}>
            {MODES.map((one) => (
              <Column
                key={one}
                picked={one === mode}
                className="text-[13px] text-ink-muted"
              >
                {t(DOES[one])}
              </Column>
            ))}
          </Line>
        </div>
        {some && (
          <>
            <Block
              title={
                <>
                  {t("encoding.picture.title")}
                  <Hint
                    text={
                      t("encoding.picture.hint") +
                      (unmeasured
                        ? ` ${t("encoding.picture.hint.card", { card: CARDS[unmeasured]! })}`
                        : "")
                    }
                  />
                </>
              }
            >
              {ready && <Signal comparison={comparison} />}
            </Block>
            <div role="rowgroup" className="[&>:first-child]:border-t-0">
              {rows.map((row) =>
                ready ? (
                  <PictureRow key={row.targets[0].id} row={row} mode={mode} />
                ) : (
                  <Line
                    key={row.targets[0].id}
                    head={<Who targets={row.targets} />}
                  >
                    {MODES.map((one) => (
                      <Column key={one} picked={one === mode}>
                        …
                      </Column>
                    ))}
                  </Line>
                ),
              )}
              {left.length > 0 && <LeftOut targets={left} />}
            </div>
            <Block title={t("encoding.cost.title")} />
            <div role="rowgroup" className="[&>:first-child]:border-t-0">
              <Line head={t("encoding.weight.title")}>
                {MODES.map((one) => {
                  const { weight } = plans[one];
                  const heft = heftOf(weight);
                  return (
                    <Cost
                      key={one}
                      picked={one === mode}
                      share={ready && heft !== "unknown" ? weight.load : null}
                      tone={
                        heft === "over"
                          ? "bad"
                          : heft === "heavy"
                            ? "warn"
                            : "ok"
                      }
                      value={ready ? t(HEFTS[heft]) : "…"}
                      detail={
                        ready && weight.on && weight.on !== "unknown"
                          ? t(`encoding.weight.${weight.on}`)
                          : undefined
                      }
                    />
                  );
                })}
              </Line>
              <Line
                head={
                  <>
                    {t("encoding.internet.title")}
                    <Upload measuring={measuring} onMeasure={onMeasure} />
                  </>
                }
              >
                {MODES.map((one) => {
                  const { cost, fit } = plans[one];
                  return (
                    <Cost
                      key={one}
                      picked={one === mode}
                      share={
                        ready && uploadMbps
                          ? cost.uploadKbps / 1000 / uploadMbps
                          : null
                      }
                      tone={
                        fit === "bad" ? "bad" : fit === "warn" ? "warn" : "ok"
                      }
                      value={ready ? fmt.bitrate(cost.uploadKbps) : "…"}
                      detail={
                        ready && (fit === "warn" || fit === "bad")
                          ? t(`encoding.internet.${fit}`)
                          : undefined
                      }
                    />
                  );
                })}
              </Line>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
