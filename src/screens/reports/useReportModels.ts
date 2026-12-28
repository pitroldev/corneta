import { useMemo } from "react";
import type { ChartMarker, ChartSeries } from "../../components/LineChart";
import { useI18n } from "../../lib/i18n";
import type { PlaybackSource } from "../../lib/playbackClock";
import { fractionalIndexAt } from "../../lib/replay";
import {
  bitrateSeries,
  cpuSeries,
  gpuSeries,
  memorySeries,
  obsRenderSeries,
  type ReportAnalysis,
} from "../../lib/report";
import type { SessionData } from "../../lib/types";
import { platformColor, relativeTime, sampleAt } from "./reportUtils";

interface ReportTechnicalModel {
  markers: ChartMarker[];
  bitrateSeries: ChartSeries[];
  machineSeries: ChartSeries[];
  obsSeries: ChartSeries[];
  hasMachineData: boolean;
}

export function useReportTechnicalModel(
  data: SessionData,
  analysis: ReportAnalysis,
): ReportTechnicalModel {
  const { t } = useI18n();
  return useMemo(() => {
    const cpu = cpuSeries(data);
    const gpu = gpuSeries(data);
    const memory = memorySeries(data);
    const hasMachineData =
      cpu.some((value) => value != null) ||
      gpu.some((value) => value != null) ||
      memory.some((value) => value != null);
    return {
      markers: analysis.events
        .filter(
          (event) =>
            event.kind === "reconnect" ||
            event.kind === "error" ||
            event.kind === "signal",
        )
        .map((event) => ({
          index: sampleAt(data.samples, event.t),
          color:
            event.kind === "error"
              ? "#ef4444"
              : event.kind === "signal"
                ? "#a855f7"
                : "#f97316",
        })),
      bitrateSeries: data.meta.platforms.map((platform) => ({
        label: platform.name,
        color: platformColor(platform.platformId),
        values: bitrateSeries(data, platform.id).map((value) =>
          value == null ? null : value / 1000,
        ),
      })),
      machineSeries: [
        { label: "CPU", color: "#ff7a45", values: cpu },
        ...(gpu.some((value) => value != null)
          ? [{ label: "GPU", color: "#56b3ff", values: gpu }]
          : []),
        ...(memory.some((value) => value != null)
          ? [
              {
                label: t("reports.machine.memory"),
                color: "#a78bfa",
                values: memory,
              },
            ]
          : []),
      ],
      obsSeries: [
        {
          label: t("reports.obs.series"),
          color: "#a855f7",
          values: obsRenderSeries(data),
        },
      ],
      hasMachineData,
    };
  }, [analysis, data, t]);
}

/** Ties the charts of the closed subjects to the times of the live and to its video. */
export interface ReportTimeline {
  sampleClock: PlaybackSource;
  viewerClock: PlaybackSource;
  /** Opens the video at an instant; absent when there is none. */
  watch?: (epoch: number) => void;
  watchSample?: (index: number) => void;
  watchViewer?: (index: number) => void;
  relative: (epoch: number) => string;
  relativeAtSample: (index: number) => string;
  relativeAtViewer: (index: number) => string;
}

/** The same clock, in positions of a list of readings. */
const clockOver = (clock: PlaybackSource, times: number[]): PlaybackSource => ({
  subscribe: clock.subscribe,
  getSnapshot: () => {
    const epoch = clock.getSnapshot();
    return epoch == null ? null : fractionalIndexAt(times, epoch);
  },
});

export function useReportTimeline(
  data: SessionData | null,
  clock: PlaybackSource,
  watch: ((epoch: number) => void) | undefined,
): ReportTimeline {
  const startedAt = data?.meta.startedAt ?? 0;
  const samples = data?.samples;
  const viewerSamples = data?.viewerSamples;
  return useMemo(() => {
    const over = (readings: readonly { t: number }[] = []) => {
      const times = readings.map(({ t }) => t);
      const at = (index: number) =>
        times[Math.min(Math.round(index), times.length - 1)] ?? startedAt;
      return {
        clock: clockOver(clock, times),
        watch: watch && ((index: number) => watch(at(index))),
        relative: (index: number) => relativeTime(startedAt, at(index)),
      };
    };
    const sample = over(samples);
    const viewer = over(viewerSamples);
    return {
      sampleClock: sample.clock,
      viewerClock: viewer.clock,
      watch,
      watchSample: sample.watch,
      watchViewer: viewer.watch,
      relative: (epoch) => relativeTime(startedAt, epoch),
      relativeAtSample: sample.relative,
      relativeAtViewer: viewer.relative,
    };
  }, [startedAt, samples, viewerSamples, clock, watch]);
}
