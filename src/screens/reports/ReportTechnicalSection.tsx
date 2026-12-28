import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Cpu,
  Gauge,
  Radio,
  type LucideIcon,
} from "lucide-react";
import { Choice } from "../../components/Choice";
import { LineChart } from "../../components/LineChart";
import { PlatformGlyph } from "../../components/ui";
import { useI18n, type MessageKey } from "../../lib/i18n";
import { hasObs, type ReportAnalysis } from "../../lib/report";
import type { SessionData } from "../../lib/types";
import { cn } from "../../lib/utils";
import { ReportFold } from "./ReportFold";
import { ReportTechnicalEventsPanel } from "./ReportTechnicalEventsPanel";
import { MODE_KEY } from "./reportUtils";
import {
  useReportTechnicalModel,
  type ReportTimeline,
} from "./useReportModels";

type View = "signal" | "machine" | "obs" | "platforms" | "events";

export function ReportTechnicalSection({
  data,
  analysis,
  timeline,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  timeline: ReportTimeline;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <ReportFold
      title={t("reports.technical.title")}
      fact={analysis.verdict.title}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <Broadcast data={data} analysis={analysis} timeline={timeline} />
    </ReportFold>
  );
}

function Broadcast({
  data,
  analysis,
  timeline,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  timeline: ReportTimeline;
}) {
  const { t, fmt } = useI18n();
  const technical = useReportTechnicalModel(data, analysis);
  const [picked, setPicked] = useState<View>("signal");
  const { verdict, windows, events, perTarget } = analysis;
  const mode = MODE_KEY[data.meta.mode];
  const measured = data.samples.length > 1;
  const views = useMemo(() => {
    const all: [View, LucideIcon, MessageKey, boolean][] = [
      ["signal", Activity, "reports.technical.tabs.signal", measured],
      [
        "machine",
        Cpu,
        "reports.technical.tabs.machine",
        measured && technical.hasMachineData,
      ],
      ["obs", Gauge, "reports.technical.tabs.obs", measured && hasObs(data)],
      [
        "platforms",
        Radio,
        "reports.technical.tabs.platforms",
        perTarget.length > 0,
      ],
      [
        "events",
        Clock,
        "reports.technical.tabs.events",
        windows.length > 0 || events.length > 0,
      ],
    ];
    return all.flatMap(([value, Icon, label, shown]) =>
      shown
        ? {
            value,
            label: (
              <>
                <Icon className="size-3.5" aria-hidden />
                {t(label)}
              </>
            ),
          }
        : [],
    );
  }, [data, events, measured, perTarget, t, technical.hasMachineData, windows]);
  const view = views.some(({ value }) => value === picked)
    ? picked
    : views[0]?.value;
  const chart = {
    n: data.samples.length,
    formatX: timeline.relativeAtSample,
    playheadSource: timeline.sampleClock,
    onSeek: timeline.watchSample,
  };
  const Verdict = verdict.tone === "ok" ? Check : AlertTriangle;

  return (
    <>
      <div className="flex items-start gap-3 text-sm">
        <Verdict
          className={cn(
            "mt-0.5 size-4 shrink-0",
            verdict.tone === "ok"
              ? "text-ok"
              : verdict.tone === "bad"
                ? "text-bad"
                : "text-warn",
          )}
          aria-hidden
        />
        <p className="min-w-0 max-w-2xl flex-1 text-pretty">{verdict.detail}</p>
        <span className="shrink-0 text-[13px] text-ink-muted">
          {t("reports.detail.mode", {
            mode: mode ? t(mode) : data.meta.mode,
          })}
        </span>
      </div>
      {view && (
        <>
          <Choice
            size="sm"
            label={t("reports.technical.tabs.label")}
            value={view}
            options={views}
            onChange={setPicked}
            className="mt-5 mb-5"
          />
          {view === "signal" && (
            <Chart
              {...chart}
              title={t("reports.bitrate.title")}
              series={technical.bitrateSeries}
              markers={technical.markers}
              formatValue={(value) => fmt.dec(value, 1)}
            >
              {technical.markers.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                  <span className="text-warn">
                    {t("reports.marker.reconnect")}
                  </span>
                  <span className="text-bad">{t("reports.marker.error")}</span>
                  <span className="text-info">
                    {t("reports.marker.noSignal")}
                  </span>
                </div>
              )}
            </Chart>
          )}
          {view === "machine" && (
            <Chart
              {...chart}
              title={t("reports.machine.title")}
              series={technical.machineSeries}
              yMax={100}
              formatValue={(value) => `${Math.round(value)}`}
              refLine={{ value: 92, label: t("reports.machine.dangerLine") }}
            />
          )}
          {view === "obs" && (
            <Chart
              {...chart}
              title={t("reports.obs.title")}
              series={technical.obsSeries}
              markers={technical.markers}
              formatValue={(value) => `${Math.round(value)}`}
            />
          )}
          {view === "platforms" && <Targets targets={perTarget} />}
          {view === "events" && (
            <ReportTechnicalEventsPanel
              analysis={analysis}
              timeline={timeline}
              startedAt={data.meta.startedAt}
              endedAt={
                data.meta.endedAt ??
                data.samples[data.samples.length - 1]?.t ??
                data.meta.startedAt
              }
            />
          )}
        </>
      )}
    </>
  );
}

function Chart({
  title,
  children,
  ...chart
}: {
  title: string;
  children?: ReactNode;
} & ComponentProps<typeof LineChart>) {
  return (
    <>
      <h4 className="mb-3 font-display text-base font-bold">{title}</h4>
      <LineChart {...chart} height={210} />
      {children}
    </>
  );
}

function Targets({ targets }: { targets: ReportAnalysis["perTarget"] }) {
  const { t, fmt } = useI18n();
  return (
    <>
      <h4 className="mb-1 font-display text-base font-bold">
        {t("reports.perTarget.title")}
      </h4>
      <ul className="divide-y divide-border-soft">
        {targets.map((target) => (
          <li key={target.id} className="flex items-center gap-3 py-3">
            <PlatformGlyph id={target.platformId} size={22} />
            <span className="min-w-0 flex-1 truncate font-display font-bold">
              {target.name}
            </span>
            <span className="flex shrink-0 gap-x-4 text-[13px] text-ink-muted">
              <span>
                {t("reports.perTarget.avgBitrate", {
                  mbps: fmt.dec(target.avgBitrate / 1000, 1),
                })}
              </span>
              <span>
                {t("reports.perTarget.dropped", { n: target.maxDropped })}
              </span>
              <span className={target.reconnects > 0 ? "text-warn" : undefined}>
                {t("reports.perTarget.reconnects", { n: target.reconnects })}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
