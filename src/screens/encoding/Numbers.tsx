import { useState, type ReactNode, type Ref } from "react";
import { ChevronDown } from "lucide-react";
import { ObsVideoFit } from "../../components/ObsVideoFit";
import { Button, PlatformGlyph } from "../../components/ui";
import { acceptsCodec } from "../../lib/estimates";
import { bold, useI18n } from "../../lib/i18n";
import {
  betterAsCopy,
  copyCeiling,
  cropCosts,
  gainsOnCard,
  sharpCopies,
  type Arrival,
  type Comparison,
  type ModePlan,
  type QualitySource,
} from "../../lib/quality";
import { joinNames } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import type { EncodingMode, Target } from "../../lib/types";
import { useEncoder } from "../../lib/useEncoder";
import { cn } from "../../lib/utils";
import { TargetTuning } from "./TargetTuning";
import { UploadRuler } from "./UploadRuler";
import { CARDS, CODECS, frameText, namesOf } from "./words";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="mb-2 font-display text-base font-bold">{title}</h4>
      {children}
    </section>
  );
}

function Obs({
  plan,
  source,
  onGuide,
}: {
  plan: ModePlan;
  source: QualitySource;
  onGuide: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const encoder = useEncoder();
  // OBS only changes its video while it is open and not streaming.
  const adjustable = useStore(
    (s) =>
      s.obs !== null &&
      s.obs !== "loading" &&
      s.obs.reachable &&
      s.snapshot.state === "stopped",
  );
  // Only what OBS said of itself: what it picks when left alone is a guess.
  const told = useStore((s) => s.obsStream?.encoder ?? null);
  const card = useStore((s) =>
    s.encoders.find((e) => e.kind === source.autoEncoder),
  );
  const { picture, sourceKbps, sourceCodec, x264Preset } = source;
  const codec = CODECS[sourceCodec];
  const compressed =
    told === "software"
      ? t("encoding.numbers.obs.byProcessor", { codec }) +
        (x264Preset ? ` (${x264Preset})` : "")
      : told && CARDS[told]
        ? t("encoding.numbers.obs.byCard", { codec, card: CARDS[told] })
        : codec;
  const ceiling = copyCeiling(plan, source);
  const sharp = sharpCopies(plan, source);
  const gain = gainsOnCard(plan, source);
  /** The names while they fit on the line. */
  const who = (targets: Target[]) =>
    targets.length > 2
      ? tp("platforms.profile.count", targets.length)
      : joinNames(namesOf(targets, t), t);
  return (
    <Section title={t("encoding.numbers.obs", { app: encoder.name })}>
      <div className="flex flex-col gap-1 rounded-lg bg-surface px-4 py-3.5 text-sm">
        <p className="font-semibold tabular-nums">
          {picture
            ? [
                frameText(picture, fmt),
                sourceKbps
                  ? fmt.bitrate(sourceKbps)
                  : t("encoding.numbers.obs.noBitrate"),
                compressed,
              ].join(" · ")
            : t("encoding.numbers.obs.nothing", { app: encoder.name })}
        </p>
        {gain && card && (
          <p className="text-ink-muted">
            {bold(t, "encoding.numbers.useCard", {
              card: card.label,
              from: Math.round(gain.from),
              to: Math.round(gain.to),
              names: who(gain.targets),
            })}
          </p>
        )}
        {ceiling && (
          <p className="text-ink-muted">
            {bold(t, "encoding.numbers.ceiling", {
              bitrate: fmt.bitrate(ceiling.kbps),
              platform: namesOf([ceiling.target], t)[0],
            })}
          </p>
        )}
        {sharp && (
          <p className="text-ink-muted">
            {bold(t, "encoding.numbers.sharp", {
              bitrate: fmt.bitrate(sharp.kbps),
              names: who(sharp.targets),
            })}
          </p>
        )}
        <button
          type="button"
          onClick={onGuide}
          className="min-h-8 self-start text-sm font-bold text-brass-text hover:underline"
        >
          {t("encoding.obs.guideLink")}
        </button>
        {encoder.app === "obs" && adjustable && <ObsVideoFit onlyIfNeeded />}
      </div>
    </Section>
  );
}

function Destination({
  mode,
  arrival,
  copy,
  source,
}: {
  mode: EncodingMode;
  arrival: Arrival;
  /** The same one without a second pass. */
  copy: Arrival;
  source: QualitySource;
}) {
  const { t, fmt } = useI18n();
  const app = useEncoder().name;
  const [tuning, setTuning] = useState(false);
  const { target, action, out, kbps, audioKbps, encoder, score, atBest } =
    arrival;
  const ownFeed = target.encoding.sourceFeed === "vertical";
  const [name] = namesOf([target], t);
  const crop = cropCosts(arrival, source);
  const how =
    action === "transcode"
      ? t(
          encoder === null
            ? "encoding.numbers.again"
            : encoder === "software"
              ? "encoding.numbers.byProcessor"
              : "encoding.numbers.byCard",
        )
      : ownFeed
        ? t("encoding.numbers.verticalCopy")
        : t("encoding.numbers.copy", { app });
  return (
    <li className="px-4 py-2.5">
      <div className="flex items-center gap-3">
        <PlatformGlyph id={target.platformId} size={28} />
        <div className="min-w-0 flex-1 text-sm">
          <div className="truncate">
            <span className="font-semibold">{name}</span>{" "}
            <span className="text-ink-muted">{how}</span>
          </div>
          <div className="text-xs tabular-nums text-ink-muted">
            {[
              out && frameText(out, fmt),
              kbps && fmt.bitrate(kbps),
              t("encoding.numbers.sound", { kbps: audioKbps }),
              score !== null &&
                t(
                  atBest
                    ? "encoding.numbers.scoreAtBest"
                    : "encoding.numbers.score",
                  { score: Math.round(score) },
                ),
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
          {action === "transcode" &&
            !ownFeed &&
            !acceptsCodec(target.platformId, source.sourceCodec) && (
              <div className="text-xs text-ink-muted">
                {t("encoding.target.codecReason", {
                  platform: name,
                  codec: CODECS[source.sourceCodec],
                })}
              </div>
            )}
          {mode === "hybrid" && betterAsCopy(arrival, copy) && (
            <div className="text-xs text-ink-muted">
              {bold(t, "encoding.numbers.copyBetter")}
            </div>
          )}
          {crop && (
            <div className="text-xs text-ink-muted">
              {bold(
                t,
                crop.scene === null
                  ? `encoding.numbers.${crop.what}`
                  : `encoding.numbers.${crop.what}In`,
                { app, scene: crop.scene ?? "" },
              )}
            </div>
          )}
        </div>
        {mode !== "passthrough" && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={tuning}
            aria-label={t("encoding.numbers.tuneFor", { platform: name })}
            onClick={() => setTuning(!tuning)}
          >
            {t("encoding.numbers.tune")}
            <ChevronDown
              className={cn(
                "size-4 transition-transform",
                tuning && "rotate-180",
              )}
              aria-hidden
            />
          </Button>
        )}
      </div>
      {tuning && mode !== "passthrough" && (
        <div className="mt-2.5">
          <TargetTuning mode={mode} arrival={arrival} />
        </div>
      )}
    </li>
  );
}

function Machine() {
  const { t } = useI18n();
  const encoders = useStore((s) => s.encoders);
  const failed = useStore((s) => s.encodersError);
  const refreshEncoders = useStore((s) => s.refreshEncoders);
  if (encoders.length === 0)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-surface px-4 py-3.5 text-sm text-ink-muted">
        <p className="min-w-0 flex-1">
          {t(failed ? "encoding.encoders.error" : "encoding.encoders.loading")}
        </p>
        {failed && (
          <Button size="sm" onClick={() => void refreshEncoders()}>
            {t("golive.error.retry")}
          </Button>
        )}
      </div>
    );
  return (
    <div className="rounded-lg bg-surface px-4 py-3.5 text-sm">
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {encoders.map((e) => (
          <li
            key={e.kind}
            className={cn(
              "font-semibold",
              !e.available && "text-ink-faint line-through",
            )}
          >
            {e.label}
            {!e.available && (
              <span className="sr-only">
                {t("encoding.encoders.unavailable.sr")}
              </span>
            )}
          </li>
        ))}
      </ul>
      {!encoders.some((e) => e.available && e.kind !== "software") && (
        <p className="mt-1 text-ink-muted">{t("encoding.encoders.noHw")}</p>
      )}
    </div>
  );
}

/** The numbers behind the table and everything that can be changed in them, out of the way until asked for. */
export function Numbers({
  mode,
  comparison,
  source,
  open,
  toggle,
  onToggle,
  onGuide,
  measuring,
  onMeasure,
}: {
  mode: EncodingMode;
  comparison: Comparison;
  source: QualitySource;
  open: boolean;
  toggle: Ref<HTMLButtonElement>;
  onToggle: () => void;
  onGuide: () => void;
  measuring: boolean;
  onMeasure: () => void;
}) {
  const { t } = useI18n();
  const plan = comparison.plans[mode];
  return (
    <div className="mt-4">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-ink-muted transition-colors hover:text-ink"
      >
        {t("encoding.numbers.title")}
        <ChevronDown
          className={cn("size-4 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open && (
        <div className="mt-3 flex flex-col gap-6">
          <Obs plan={plan} source={source} onGuide={onGuide} />
          {plan.arrivals.length > 0 && (
            <Section title={t("encoding.numbers.each")}>
              <ul className="divide-y divide-border-soft rounded-lg bg-surface">
                {plan.arrivals.map((arrival, at) => (
                  <Destination
                    key={arrival.target.id}
                    mode={mode}
                    arrival={arrival}
                    copy={comparison.plans.passthrough.arrivals[at]}
                    source={source}
                  />
                ))}
              </ul>
              {mode === "passthrough" && (
                <p className="mt-2 px-4 text-sm text-ink-muted">
                  {bold(t, "encoding.tuning.passthrough.empty")}
                </p>
              )}
            </Section>
          )}
          <Section title={t("encoding.internet.title")}>
            <UploadRuler
              plan={plan}
              measuring={measuring}
              onMeasure={onMeasure}
            />
          </Section>
          <Section title={t("encoding.encoders.title")}>
            <Machine />
          </Section>
        </div>
      )}
    </div>
  );
}
