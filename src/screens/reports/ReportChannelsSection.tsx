import { useMemo, useState } from "react";
import {
  Gem,
  Heart,
  MessageSquare,
  Rocket,
  Star,
  type LucideIcon,
} from "lucide-react";
import { LineChart } from "../../components/LineChart";
import { PlatformGlyph } from "../../components/ui";
import {
  audienceStartedAt,
  audienceStatusText,
  embeddedAudienceText,
} from "../../lib/audience";
import { useI18n } from "../../lib/i18n";
import {
  viewerSeriesFor,
  type ChannelStats,
  type ReportAnalysis,
} from "../../lib/report";
import { audienceShares } from "../../lib/reportCommunity";
import type { SessionData } from "../../lib/types";
import { ReportFold } from "./ReportFold";
import { channelColors } from "./reportUtils";
import type { ReportTimeline } from "./useReportModels";

/** How the live went on each channel; with a single one, the top of the report already tells it. */
export function ReportChannelsSection({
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
  const { channels } = analysis.byChannel;
  const shares = useMemo(() => audienceShares(channels), [channels]);
  if (channels.length < 2) return null;
  return (
    <ReportFold
      title={t("reports.split.byChannel")}
      fact={
        shares.size > 0 ? (
          <span className="flex items-center gap-4">
            {channels
              .filter(({ key }) => shares.has(key))
              .map(({ key, platform, source }) => (
                <span
                  key={key}
                  className="flex items-center gap-1.5 [&>div]:shadow-none"
                >
                  <PlatformGlyph id={platform} size={16} />
                  <span className="sr-only">{source}</span>
                  {shares.get(key)}%
                </span>
              ))}
          </span>
        ) : (
          channels.map(({ source }) => source).join(", ")
        )
      }
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <Channels
        data={data}
        analysis={analysis}
        shares={shares}
        timeline={timeline}
      />
    </ReportFold>
  );
}

function Channels({
  data,
  analysis: { byChannel },
  shares,
  timeline,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  shares: ReadonlyMap<string, number>;
  timeline: ReportTimeline;
}) {
  const { t, tp, fmt } = useI18n();
  const { channels, followersNet, hasChatByChannel, unattributedAlerts } =
    byChannel;
  const colors = useMemo(() => channelColors(channels), [channels]);
  const series = useMemo(
    () =>
      channels
        .filter(({ viewers }) => viewers.hasData)
        .map(({ key, source }) => ({
          label: source,
          color: colors[key],
          values: viewerSeriesFor(data, key),
        })),
    [channels, colors, data],
  );
  const notes = [
    followersNet && t("reports.channels.followersNote"),
    !hasChatByChannel && t("reports.channels.oldChatNote"),
    unattributedAlerts > 0 &&
      tp("reports.channels.unattributed", unattributedAlerts),
  ].filter((note) => note !== false);
  return (
    <>
      {series.length > 1 && data.viewerSamples.length > 1 && (
        <div className="mb-6">
          <h4 className="mb-3 font-display text-base font-bold">
            {t("reports.audience.title")}
          </h4>
          <LineChart
            series={series}
            n={data.viewerSamples.length}
            height={200}
            formatValue={(value) => fmt.num(Math.round(value))}
            formatX={timeline.relativeAtViewer}
            playheadSource={timeline.viewerClock}
            onSeek={timeline.watchViewer}
          />
        </div>
      )}
      <ul className="divide-y divide-border-soft border-t border-border-soft">
        {channels.map((channel) => (
          <ChannelRow
            key={channel.key}
            channel={channel}
            share={shares.get(channel.key)}
            color={colors[channel.key]}
          />
        ))}
      </ul>
      {notes.length > 0 && (
        <div className="mt-5 flex max-w-2xl flex-col gap-1.5 text-[13px] text-pretty text-ink-muted">
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
    </>
  );
}

function ChannelRow({
  channel: { platform, source, viewers, chat, followers, alerts, audience },
  share,
  color,
}: {
  channel: ChannelStats;
  /** Its part of the audience; absent when nobody measured it. */
  share: number | undefined;
  color: string;
}) {
  const { t, tp, fmt } = useI18n();
  const startedAt = audienceStartedAt(audience?.startedAt, { t, fmt });
  const counts: [LucideIcon, string, string][] = [];
  if (chat.hasData && chat.total > 0)
    counts.push([
      MessageSquare,
      fmt.num(chat.total),
      tp("reports.figure.messages", chat.total),
    ]);
  if (followers.hasData && followers.gained !== 0)
    counts.push([
      Heart,
      `${followers.gained > 0 ? "+" : ""}${fmt.num(followers.gained)}`,
      tp("reports.figure.followers", Math.abs(followers.gained)),
    ]);
  if (alerts.subs > 0)
    counts.push([
      Star,
      fmt.num(alerts.subs),
      tp("reports.figure.subs", alerts.subs),
    ]);
  if (alerts.bits > 0)
    counts.push([
      Gem,
      fmt.num(Math.round(alerts.bits)),
      tp("reports.figure.bits", alerts.bits),
    ]);
  if (alerts.raids > 0)
    counts.push([
      Rocket,
      fmt.num(alerts.raids),
      tp("reports.alerts.kind.raid", alerts.raids),
    ]);
  const status =
    audience?.status &&
    (audience.status === "unavailable"
      ? t("reports.channel.audienceUnavailable")
      : (embeddedAudienceText(
          {
            audienceStatus: audience.status,
            audienceOrigin: audience.origin,
            embeddedViewers: audience.embeddedViewers,
          },
          { t, fmt },
        ) ??
        audienceStatusText(
          {
            audienceStatus: audience.status,
            audienceOrigin: audience.origin,
          },
          t,
        )));

  return (
    <li className="py-3.5 last:pb-0">
      <div className="flex items-center gap-3">
        <PlatformGlyph id={platform} size={24} />
        <span className="min-w-0 flex-1 truncate font-display text-[15px] font-bold">
          {source}
        </span>
        {viewers.hasData && (
          <span className="flex shrink-0 gap-4 text-[13px] text-ink-muted">
            <span>
              <b className="tabular-nums text-ink">{fmt.num(viewers.peak)}</b>{" "}
              {t("reports.figure.peak")}
            </span>
            <span>
              <b className="tabular-nums text-ink">{fmt.num(viewers.avg)}</b>{" "}
              {t("reports.figure.avg")}
            </span>
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-col gap-2 pl-9 text-[13px] text-ink-muted empty:hidden">
        {share !== undefined && (
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(share, 1.5)}%`,
                  background: color,
                }}
              />
            </div>
            <span className="shrink-0 tabular-nums">
              {t("reports.channel.share", { pct: share })}
            </span>
          </div>
        )}
        {counts.length > 0 && (
          <div className="flex flex-wrap gap-x-5 gap-y-1.5">
            {counts.map(([Icon, value, label]) => (
              <span key={label} className="flex items-center gap-1.5">
                <Icon className="size-3.5 text-ink-faint" aria-hidden />
                <span>
                  <b className="tabular-nums text-ink">{value}</b> {label}
                </span>
              </span>
            ))}
          </div>
        )}
        {audience?.title && <p className="wrap-anywhere">{audience.title}</p>}
        {status && <p>{t("reports.channel.audienceLatest", { status })}</p>}
        {startedAt && <p>{startedAt}</p>}
      </div>
    </li>
  );
}
