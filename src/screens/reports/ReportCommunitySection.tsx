import { useMemo, useState } from "react";
import {
  CircleArrowUp,
  Coins,
  Flame,
  Gem,
  Gift,
  HandHeart,
  Heart,
  Medal,
  MessageSquare,
  Rocket,
  Sparkles,
  Star,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import { Choice } from "../../components/Choice";
import { LineChart } from "../../components/LineChart";
import { rich, useI18n } from "../../lib/i18n";
import {
  chatRateSeries,
  chatRateSeriesFor,
  type ReportAnalysis,
} from "../../lib/report";
import { communityAlerts, raidToName } from "../../lib/reportCommunity";
import type { SessionData } from "../../lib/types";
import { ReportFold } from "./ReportFold";
import { channelColors, sampleAt } from "./reportUtils";
import type { ReportTimeline } from "./useReportModels";

const ALERTS: [string, string, LucideIcon][] = [
  ["sub", "reports.alerts.kind.sub", Star],
  ["resub", "reports.alerts.kind.resub", Sparkles],
  ["subgift", "reports.alerts.kind.subgift", Gift],
  ["member", "reports.alerts.kind.member", Medal],
  ["superchat", "reports.alerts.kind.superchat", MessageSquare],
  ["raid", "reports.alerts.kind.raid", Rocket],
  ["follow", "reports.alerts.kind.follow", Heart],
  ["upgrade", "reports.alerts.kind.upgrade", CircleArrowUp],
  ["gift", "reports.alerts.kind.gift", Gift],
  ["kicks", "reports.alerts.kind.kicks", Coins],
  ["reward", "reports.alerts.kind.reward", Ticket],
  ["streak", "reports.alerts.kind.streak", Flame],
  ["charity", "reports.alerts.kind.charity", HandHeart],
];

export function ReportCommunitySection({
  data,
  analysis,
  chatSaved,
  timeline,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  /** Whether the messages themselves were kept, and not only how many there were. */
  chatSaved: boolean;
  timeline: ReportTimeline;
}) {
  const { t, tp, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  const { alerts, chat, byChannel } = analysis;
  const counts = communityAlerts(alerts, byChannel.followersNet);
  const raid = raidToName(analysis);
  const kinds = ALERTS.filter(([kind]) => counts[kind]).map(
    ([kind, label, icon]) => ({
      kind,
      icon,
      count: fmt.num(counts[kind]),
      label:
        tp(label, counts[kind]) +
        (kind === "raid" && alerts.raids > 1 && alerts.raidViewers > 0
          ? ` (+${fmt.num(alerts.raidViewers)})`
          : ""),
    }),
  );
  if (alerts.bits > 0)
    kinds.push({
      kind: "bits",
      icon: Gem,
      count: fmt.num(alerts.bits),
      label: t("reports.alerts.bitsTotal"),
    });
  const talked = chat.hasData && data.samples.length > 1;
  if (!kinds.length && !talked) return null;

  return (
    <ReportFold
      title={t("reports.community.title")}
      fact={
        talked
          ? tp("reports.community.peak", chat.peakPerMin, {
              count: fmt.num(chat.peakPerMin),
            })
          : kinds.map(({ count, label }) => `${count} ${label}`).join(" · ")
      }
      open={open}
      onToggle={() => setOpen(!open)}
    >
      {kinds.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {kinds.map(({ kind, icon: Icon, count, label }) => (
            <span key={kind} className="flex items-center gap-2">
              <Icon className="size-4 text-ink-faint" aria-hidden />
              <span className="text-ink-muted">
                <b className="text-ink">{count}</b> {label}
              </span>
            </span>
          ))}
          {raid && (
            <p className="basis-full text-ink-muted">
              {rich(
                t,
                alerts.raids > 1
                  ? "reports.alerts.topRaid"
                  : "analysis.highlight.raid",
                {
                  user: <b className="text-ink">{raid.user}</b>,
                  n: fmt.num(Math.round(raid.amount)),
                },
              )}
            </p>
          )}
        </div>
      )}
      {talked && (
        <Conversation
          data={data}
          analysis={analysis}
          chatSaved={chatSaved}
          timeline={timeline}
        />
      )}
    </ReportFold>
  );
}

function Conversation({
  data,
  analysis: { chat, byChannel, highlights },
  chatSaved,
  timeline,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  chatSaved: boolean;
  timeline: ReportTimeline;
}) {
  const { t, fmt } = useI18n();
  const [split, setSplit] = useState<"total" | "channel">("total");
  const channels = useMemo(
    () => byChannel.channels.filter((channel) => channel.chat.total > 0),
    [byChannel.channels],
  );
  const canSplit = byChannel.hasChatByChannel && channels.length > 1;
  const series = useMemo(() => {
    if (split === "total")
      return [
        {
          label: t("reports.chat.series"),
          color: "#ffb323",
          values: chatRateSeries(data),
        },
      ];
    const colors = channelColors(byChannel.channels);
    return channels.map(({ key, source }) => ({
      label: source,
      color: colors[key],
      values: chatRateSeriesFor(data, key),
    }));
  }, [split, data, channels, byChannel.channels, t]);
  const markers = useMemo(
    () =>
      highlights
        .filter(({ kind }) => kind === "chat")
        .map((highlight) => ({
          index: sampleAt(data.samples, highlight.t),
          color: "#ffb323",
        })),
    [highlights, data.samples],
  );
  return (
    <>
      <div className="mb-3 flex min-h-8 items-center justify-between gap-4">
        <h4 className="font-display text-base font-bold">
          {t("reports.community.pace")}
        </h4>
        {canSplit && (
          <Choice
            size="sm"
            label={t("reports.community.pace")}
            value={split}
            options={[
              { value: "total", label: t("reports.split.total") },
              { value: "channel", label: t("reports.split.byChannel") },
            ]}
            onChange={setSplit}
          />
        )}
      </div>
      <LineChart
        series={series}
        n={data.samples.length}
        markers={markers}
        formatValue={(value) => fmt.num(Math.round(value))}
        formatX={timeline.relativeAtSample}
        playheadSource={timeline.sampleClock}
        onSeek={timeline.watchSample}
      />
      <p className="mt-3 text-[13px] text-ink-muted">
        {[
          chat.avgPerMin > 0 &&
            t("reports.community.avg", { avg: fmt.num(chat.avgPerMin) }),
          !chatSaved && t("reports.community.countOnly"),
        ]
          .filter(Boolean)
          .join(" ")}
      </p>
    </>
  );
}
