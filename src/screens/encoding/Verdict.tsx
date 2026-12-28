import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { modeTitleKey } from "../../components/QualityModes";
import { Button, SectionTitle } from "../../components/ui";
import { rich, useI18n, type I18n } from "../../lib/i18n";
import {
  adviceFor,
  alertsOf,
  type Alert,
  type Comparison,
  type Fix,
  type ModePlan,
  type Problem,
  type QualitySource,
} from "../../lib/quality";
import { joinNames } from "../../lib/readiness";
import type { AppConfig, EncodingMode, Target } from "../../lib/types";
import { useEncoder } from "../../lib/useEncoder";
import { CODECS, maxText, namesOf, overText, STOPS, uploadText } from "./words";

function whyText({ best, why, notes }: Comparison, i18n: I18n, app: string) {
  const { t, tp } = i18n;
  const mode = t(modeTitleKey(best));
  if (why.kind === "internet") return t("encoding.why.internet", { mode, app });
  if (why.kind === "fits") return t("encoding.why.fits", { mode });
  if (why.kind === "asIs") {
    const note = notes[best];
    return note.kind === "same"
      ? t("encoding.why.same", { a: mode, b: t(modeTitleKey(note.as)), app })
      : t("encoding.why.asIs", { mode });
  }
  const names = joinNames(namesOf(why.targets, t), t);
  if (why.because === "limits")
    return tp("encoding.why.limits", why.targets.length, { mode, names, app });
  return t(why.because ? "encoding.why.shape" : "encoding.why.only", {
    mode,
    names,
  });
}

/** Problems of the whole mode, not of the picture of some destination. */
const isWhole = ({ kind }: Problem) =>
  kind === "internet" || kind === "sessions" || kind === "heavy";

function problemText(
  { kind, arrivals }: Problem,
  { cost, weight }: ModePlan,
  { uploadMbps, maxSessions }: Comparison["limits"],
  { t, tp, fmt }: I18n,
  app: string,
): string {
  const targets = arrivals.map((a) => a.target);
  const names = joinNames(namesOf(targets, t), t);
  const [{ action, trouble } = arrivals[0]] = arrivals;
  if (kind === "internet")
    return t("encoding.alert.internet", {
      need: fmt.bitrate(cost.uploadKbps),
      have: uploadText(uploadMbps!, fmt),
    });
  if (kind === "sessions")
    return t("encoding.alert.sessions", {
      n: cost.hwTranscodeCount,
      max: maxSessions!,
    });
  if (kind === "heavy")
    return t(
      weight.on === "processor"
        ? "encoding.alert.heavy.processor"
        : "encoding.alert.heavy.card",
    );
  if (trouble?.kind === "stretched")
    return t("encoding.alert.stretched", { names, app });
  if (trouble?.kind === "codec")
    return tp("encoding.alert.codec", targets.length, {
      names,
      codec: CODECS[trouble.codec],
    });
  if (trouble && "max" in trouble)
    return tp(
      action === "copy" ? "encoding.alert.over" : "encoding.alert.chosen",
      targets.length,
      {
        names,
        app,
        max: maxText(trouble, fmt),
        now: overText(trouble, arrivals[0], fmt),
      },
    );
  return tp(
    trouble?.kind === "sideways" && !trouble.sure
      ? "encoding.alert.maybeSideways"
      : "encoding.alert.sideways",
    targets.length,
    { names, app },
  );
}

/** In as few lines as say it: the cells of the table tell what happens on each destination. */
function linesOf(
  { problems }: Alert,
  plan: ModePlan,
  limits: Comparison["limits"],
  i18n: I18n,
  app: string,
): string[] {
  const { t } = i18n;
  const line = (one: Problem) => problemText(one, plan, limits, i18n, app);
  const pictures = problems.filter((one) => !isWhole(one));
  const hit = plan.arrivals.filter((a) =>
    pictures.some((one) => one.arrivals.includes(a)),
  );
  return [
    ...(pictures.length > 1
      ? [
          t("encoding.alert.several", {
            names: joinNames(
              namesOf(
                hit.map((a) => a.target),
                t,
              ),
              t,
            ),
          }),
        ]
      : pictures.map(line)),
    ...problems.filter(isWhole).map(line),
  ];
}

/** The one thing to know on top: the best mode here, or what goes wrong in the one in use. */
export function Verdict({
  config,
  comparison,
  source,
  ready,
  onFix,
  onGuide,
  onTuning,
}: {
  config: AppConfig;
  comparison: Comparison;
  source: QualitySource;
  ready: boolean;
  onFix: (fix: Fix) => void;
  onGuide: () => void;
  onTuning: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const app = useEncoder().name;
  const { mode } = config;
  const { best, redo, notes, rows, plans, limits } = comparison;
  const alerts = ready ? alertsOf(mode, comparison) : [];
  /** Smart may need more than being picked: the same button then sets what it has to re-encode. */
  const moveLabel = (one: EncodingMode, again: Target[] = []) =>
    t(again.length > 0 ? "encoding.why.settle" : "encoding.why.use", {
      mode: t(modeTitleKey(one)),
    });

  const link = (label: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="font-bold text-brass-text hover:underline"
    >
      {label}
    </button>
  );
  const advice = (problem: Problem): ReactNode => {
    const { kind, arrivals } = problem;
    const alone = plans[mode].arrivals.length === 1;
    const guide = link(t("encoding.band.fix.passthrough.link"), onGuide);
    if (kind === "internet") {
      const { because } = adviceFor(config, source, limits.uploadMbps);
      if (because.kind === "internet")
        return rich(
          t,
          alone
            ? "encoding.band.fix.passthroughOnly"
            : "encoding.band.fix.passthrough",
          { app, link: guide },
        );
      return t(alone ? "encoding.band.fix.none" : "encoding.band.fix.fewer");
    }
    if (!isWhole(problem))
      return rich(t, "encoding.alert.onlyObs", { app, link: guide });
    if (mode === "hybrid") {
      const copies = plans.passthrough.arrivals;
      if (kind === "heavy" && copies.some((a) => a.trouble?.kind === "kbps"))
        return rich(t, "encoding.alert.heavy.fix", { app, link: guide });
      const again = arrivals.map((a) => a.target.id);
      if (copies.some((a) => !a.trouble && again.includes(a.target.id)))
        return rich(t, "encoding.alert.sessions.fix", {
          link: link(t("encoding.band.fix.tuning.link"), onTuning),
        });
    }
    return alone ? null : t("encoding.alert.heavy.fewer");
  };
  const fixLabel = (problems: Problem[], fix: Fix) =>
    fix.mode
      ? moveLabel(fix.mode, fix.redo)
      : fix.save
        ? t("encoding.fix.save", { stop: t(STOPS[fix.save.to]) })
        : t(
            fix.lower
              ? "encoding.fix.lower"
              : problems.every((one) => one.kind === "sideways")
                ? "encoding.fix.upright"
                : "encoding.fix.redo",
          );
  const better =
    ready &&
    rows.length > 0 &&
    alerts.length === 0 &&
    best !== mode &&
    notes[mode].kind !== "same";

  return (
    <div aria-live="polite">
      <SectionTitle
        title={t("encoding.header.title")}
        subtitle={
          rows.length === 0
            ? t("encoding.header.subtitle")
            : !ready
              ? t("encoding.why.reading")
              : alerts.length > 0
                ? undefined
                : whyText(comparison, i18n, app)
        }
        right={
          better && (
            <Button
              variant="primary"
              className="shrink-0"
              onClick={() => onFix({ mode: best, redo })}
            >
              {moveLabel(best, redo)}
            </Button>
          )
        }
      />
      {alerts.map((alert) => {
        const { problems, fix } = alert;
        const lines = linesOf(alert, plans[mode], limits, i18n, app);
        const next = fix ? null : advice(problems[0]);
        return (
          <div
            key={lines[0]}
            className="-mt-3 mb-4 flex items-center gap-3 rounded-lg bg-bad/10 px-4 py-3 text-sm"
          >
            <TriangleAlert className="size-5 shrink-0 text-bad" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {next && <p className="text-ink-muted">{next}</p>}
            </div>
            {fix && (
              <Button
                variant="primary"
                size="sm"
                className="shrink-0"
                onClick={() => onFix(fix)}
              >
                {fixLabel(problems, fix)}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
