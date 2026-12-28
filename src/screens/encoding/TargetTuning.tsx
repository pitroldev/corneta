import { Suspense, lazy, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Crosshair } from "lucide-react";
import { Choice } from "../../components/Choice";
import { Select } from "../../components/Select";
import { Button, Hint } from "../../components/ui";
import { bold, rich, useI18n, type I18n } from "../../lib/i18n";
import { presetOf } from "../../lib/platforms";
import { presetIn, stopsOf, type Arrival } from "../../lib/quality";
import { useStore } from "../../lib/store";
import type {
  EncoderInfo,
  EncoderKind,
  EncodingAction,
  EncodingMode,
  Target,
} from "../../lib/types";
import { cn } from "../../lib/utils";
import { namesOf, STOPS } from "./words";

const ReframeEditor = lazy(() =>
  import("../../components/ReframeEditor").then((m) => ({
    default: m.ReframeEditor,
  })),
);

const MIN_KBPS = 1000;
const MAX_KBPS = 51000;
const clamp = (kbps: number) =>
  Math.min(MAX_KBPS, Math.max(MIN_KBPS, Math.round(kbps)));

const encoderText = ({ kind, label }: EncoderInfo, t: I18n["t"]) =>
  kind === "software"
    ? t("encoding.encoder.cpu")
    : t("encoding.encoder.gpu", { label });

function Bitrate({ target, name }: { target: Target; name: string }) {
  const { t, fmt } = useI18n();
  const updateTarget = useStore((s) => s.updateTarget);
  const [typing, setTyping] = useState(false);
  // A number half typed would move the whole table, so it counts on Enter or on leaving the field.
  const [draft, setDraft] = useState<string | null>(null);
  const preset = presetIn(target);
  const now = preset.videoBitrateKbps;
  const standard = presetOf(target.platformId).recommended.videoBitrateKbps;
  const set = (videoBitrateKbps: number) =>
    updateTarget(target.id, {
      encoding: {
        ...target.encoding,
        preset: { ...preset, videoBitrateKbps },
      },
    });

  const stops = stopsOf(target.platformId);
  const stop = stops.find((one) => one.kbps === now);
  const typed = draft === null ? now : Number(draft);
  const invalid = !(typed >= MIN_KBPS && typed <= MAX_KBPS);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1 text-xs font-semibold text-ink-faint">
        {t("encoding.target.quality.label")}
        <Hint text={t("encoding.target.quality.hint")} />
      </span>
      <Choice
        size="sm"
        label={t("encoding.target.quality.label")}
        value={stop?.id ?? null}
        options={stops.map(({ id }) => ({ value: id, label: t(STOPS[id]) }))}
        onChange={(id) => set(stops.find((one) => one.id === id)!.kbps)}
      />
      <div className="flex min-h-8 flex-wrap items-center gap-2 text-xs text-ink-muted">
        {typing ? (
          <>
            <input
              type="number"
              step={500}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- Focus follows an explicit request to edit this value.
              autoFocus
              value={draft ?? String(now)}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              onBlur={() => {
                if (draft !== null)
                  set(
                    draft.trim() !== "" && Number.isFinite(typed)
                      ? clamp(typed)
                      : standard,
                  );
                setDraft(null);
              }}
              aria-invalid={invalid || undefined}
              aria-label={t("encoding.target.bitrate.aria", { platform: name })}
              className={cn(
                "h-8 w-24 rounded-md border-2 bg-surface px-2 text-sm tabular-nums text-ink outline-none",
                invalid ? "border-bad" : "border-border focus:border-brass",
              )}
            />
            <span>kbps</span>
            <button
              type="button"
              onClick={() => setTyping(false)}
              className="min-h-8 font-semibold hover:text-ink hover:underline"
            >
              {t("encoding.target.bitrate.close")}
            </button>
            {invalid ? (
              <span className="font-medium text-bad">
                {t("encoding.target.bitrate.range", {
                  min: MIN_KBPS,
                  max: MAX_KBPS,
                })}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => set(standard)}
                className="min-h-8 font-bold text-brass-text hover:underline"
              >
                {t("encoding.target.bitrate.useRecommended", {
                  kbps: standard,
                })}
              </button>
            )}
          </>
        ) : (
          <span>
            {rich(t, "encoding.target.quality.summary", {
              stop: t(stop ? STOPS[stop.id] : "encoding.target.quality.custom"),
              bitrate: fmt.bitrate(now),
              link: (
                <button
                  type="button"
                  onClick={() => setTyping(true)}
                  className="min-h-8 font-bold text-brass-text hover:underline"
                >
                  {t("encoding.target.bitrate.edit")}
                </button>
              ),
            })}
          </span>
        )}
      </div>
    </div>
  );
}

function Encoder({ target, name }: { target: Target; name: string }) {
  const { t } = useI18n();
  const updateTarget = useStore((s) => s.updateTarget);
  const encoders = useStore((s) => s.encoders).filter((e) => e.available);
  const auto = encoders.find((e) => e.kind !== "software") ?? encoders[0];
  const { encoder } = target.encoding;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1 text-xs font-semibold text-ink-faint">
        {t("encoding.target.encoder.label")}
        <Hint text={t("encoding.target.encoder.hint")} />
      </span>
      <Select<EncoderKind>
        size="sm"
        className="w-56"
        aria-label={t("encoding.target.encoder.aria", { platform: name })}
        value={encoder}
        options={[
          { value: "auto", label: t("encoding.target.encoder.auto") },
          ...encoders.map((e) => ({ value: e.kind, label: encoderText(e, t) })),
        ]}
        onChange={(kind) =>
          updateTarget(target.id, {
            encoding: { ...target.encoding, encoder: kind },
          })
        }
      />
      {encoder === "auto" && auto && (
        <span className="flex min-h-8 items-center text-xs text-ink-muted">
          {t("encoding.target.encoder.uses", { encoder: encoderText(auto, t) })}
        </span>
      )}
    </div>
  );
}

/** What can be changed in what one platform gets. */
export function TargetTuning({
  mode,
  arrival,
}: {
  mode: EncodingMode;
  arrival: Arrival;
}) {
  const { t } = useI18n();
  const updateTarget = useStore((s) => s.updateTarget);
  const [reframing, setReframing] = useState(false);
  const { target, action, trouble, upright } = arrival;
  const [name] = namesOf([target], t);
  const { hybridOverride, sourceFeed } = target.encoding;
  // The separate vertical canvas is already framed in OBS.
  const ownFeed = sourceFeed === "vertical";
  return (
    <div className="flex flex-col gap-4 rounded-md bg-surface-2 p-4">
      {mode === "hybrid" && (
        <Choice<EncodingAction | "auto">
          size="sm"
          label={t("encoding.target.override.label", { platform: name })}
          value={hybridOverride ?? "auto"}
          options={[
            { value: "auto", label: t("encoding.target.override.auto") },
            {
              value: "transcode",
              label: t("encoding.target.override.transcode"),
            },
            { value: "copy", label: t("encoding.target.override.copy") },
          ]}
          onChange={(value) =>
            updateTarget(target.id, {
              encoding: {
                ...target.encoding,
                hybridOverride: value === "auto" ? undefined : value,
              },
            })
          }
        />
      )}
      {action === "copy" ? (
        <div className="text-sm">
          <p className="font-semibold">{t("encoding.target.copy.headline")}</p>
          <p className="text-ink-muted">{t("encoding.target.copy.body")}</p>
          {trouble && (
            <p className="mt-1 text-bad">
              {bold(t, "encoding.target.copy.warn", { platform: name })}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Bitrate target={target} name={name} />
          <Encoder target={target} name={name} />
        </div>
      )}
      {action === "transcode" && upright && !ownFeed && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setReframing(true)}
        >
          <Crosshair className="size-4" aria-hidden />
          {t("encoding.target.reframe")}
        </Button>
      )}
      <Suspense fallback={null}>
        <AnimatePresence>
          {reframing && (
            <ReframeEditor
              target={target}
              onClose={() => setReframing(false)}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
