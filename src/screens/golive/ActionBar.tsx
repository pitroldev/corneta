import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { m } from "framer-motion";
import { Clapperboard, Radio, RotateCcw, Square, X } from "lucide-react";
import { KeyTip } from "../../components/KeyTip";
import { useStartRehearsal } from "../../components/Rehearsal";
import { Button, IconButton } from "../../components/ui";
import { useObsFix } from "../../components/useObsFix";
import { rich, useI18n, useT, type MessageKey } from "../../lib/i18n";
import { useKeyTips } from "../../lib/keyTips";
import {
  barTopic,
  startStep,
  strayClicks,
  type BarTopic,
  type StartStep,
} from "../../lib/liveBar";
import { obsQuiet, type ObsNeed } from "../../lib/obsNeed";
import { platformName } from "../../lib/platforms";
import { joinNames } from "../../lib/readiness";
import {
  rehearsalFailed,
  rehearsalTested,
  rehearsalVerdict,
  rehearsalWait,
} from "../../lib/rehearsal";
import { shortcutLabel } from "../../lib/shortcuts";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { RehearsalReport } from "../../lib/types";
import { updateBusy, useUpdate } from "../../lib/updater";
import { useEncoder } from "../../lib/useEncoder";
import { useReadiness } from "../../lib/useReadiness";
import { errMsg } from "../../lib/utils";
import { accountProvider } from "../../platforms";
import { Bar, BarText, type BarTone } from "./Bar";
import { droppedText } from "./droppedText";
import { ErrorBar } from "./ErrorBar";
import type { Dropped } from "./useDroppedLive";
import type { GoLive } from "./useGoLive";
import { useUpload } from "./useUpload";

interface BarProps {
  live: GoLive;
  need: ObsNeed;
  onSetup: () => void;
}

/** As tall as GO LIVE, with a lighter label that leaves room for the message. */
const BESIDE = { size: "lg", className: "px-4 text-base" } as const;

/** Everything about going live is said and solved here, next to the button that starts it. */
export function ActionBar({
  still,
  slim,
  mouseOnBar,
  ...props
}: BarProps & {
  still: Dropped;
  slim: boolean;
  mouseOnBar: RefObject<boolean>;
}) {
  const { live, need } = props;
  const state = useStore((s) => s.snapshot.state);
  const failed = useStore(
    (s) => s.snapshot.state === "error" && !s.errorClosed,
  );
  const refused = useStore((s) => s.refusal !== null);
  const rehearsing = useStore((s) => s.rehearsing);
  const report = useStore((s) => s.rehearsal);
  const updating = useUpdate(updateBusy);
  const { enabled, pending } = useReadiness();
  const upload = useUpload();
  const rehearsed =
    !rehearsing && report?.phase === "done" && !report.cancelled;
  const topic = barTopic({
    state,
    asked: live.asked,
    rehearsing,
    rehearsed,
    failed: failed || refused,
    stillOpen: still.dropped !== null,
    warned: live.warned,
    updating,
    enabled: enabled.length,
    pending: pending.length,
    obs: need,
    upload: upload.fit,
  });
  const inBar = (): ReactNode => {
    switch (topic) {
      case "starting":
        return <Starting {...props} />;
      case "rehearsing":
        return <Rehearsing need={need} onSetup={props.onSetup} />;
      case "rehearsed":
        return <Rehearsed {...props} report={report!} />;
      case "askObs":
        return <AskObs {...props} />;
      case "stillOpen":
        return <StillOpen live={live} still={still} />;
      default:
        return <Ready {...props} topic={topic} upload={upload} />;
    }
  };
  return (
    <Turn key={topic} topic={topic} mouseOnBar={mouseOnBar}>
      {topic === "failed" ? (
        <ErrorBar live={live} still={still} onSetup={props.onSetup} />
      ) : (
        <Bar slim={slim}>{inBar()}</Bar>
      )}
    </Turn>
  );
}

function Turn({
  topic,
  mouseOnBar,
  children,
}: {
  topic: BarTopic;
  mouseOnBar: RefObject<boolean>;
  children: ReactNode;
}) {
  const stray = useRef<ReturnType<typeof strayClicks>>(null);
  useEffect(() => {
    // Whoever comes from somewhere else has seen these buttons.
    if (mouseOnBar.current)
      stray.current = strayClicks(topic, performance.now());
  }, [topic, mouseOnBar]);
  return (
    <m.div
      onClickCapture={(event) => {
        if (stray.current?.(event.detail, performance.now()))
          event.stopPropagation();
      }}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      {children}
    </m.div>
  );
}

function GoButton({
  live,
  disabled = false,
}: {
  live: GoLive;
  disabled?: boolean;
}) {
  const t = useT();
  const shortcut = useStore((s) => s.config!.settings.liveShortcut);
  const byDesktop = useKeyTips((s) => s.byDesktop);
  const { ready, pending } = useReadiness();
  const without = useNames(ready.length > 0 ? pending : []);
  const below = without
    ? t("golive.cta.without", { names: without })
    : shortcut && !byDesktop && shortcutLabel(shortcut);
  return (
    <Button
      variant="tomato"
      size="lg"
      className="relative"
      disabled={disabled}
      onClick={() => live.go()}
      aria-label={
        without
          ? t("golive.cta.aria.partial", { names: without })
          : t("golive.cta.aria")
      }
    >
      <Radio className="size-6" strokeWidth={2.5} />
      <span className="flex flex-col items-start leading-none">
        <span>{t("golive.cta")}</span>
        {below && (
          <span className="mt-1 max-w-44 truncate font-sans text-[11px] font-bold opacity-75">
            {below}
          </span>
        )}
      </span>
      {without && <KeyTip of="liveShortcut" />}
    </Button>
  );
}

function RehearseButton({
  again = false,
  disabled = false,
}: {
  again?: boolean;
  disabled?: boolean;
}) {
  const t = useT();
  const start = useStartRehearsal();
  return again ? (
    <Button variant="ghost" className="px-3" onClick={start}>
      {t("components.rehearsal.again")}
    </Button>
  ) : (
    <Button
      {...BESIDE}
      variant="outline"
      disabled={disabled}
      onClick={start}
      title={t("golive.rehearsal.hint")}
    >
      <Clapperboard className="size-5" /> {t("golive.rehearsal.cta")}
    </Button>
  );
}

function useNames(list: ReturnType<typeof useReadiness>["pending"]) {
  const t = useT();
  return joinNames(
    list.map(({ target }) => target.name || platformName(target.platformId, t)),
    t,
  );
}

function useObsButton() {
  const t = useT();
  return {
    botao: (
      <strong className="text-ink">
        {t("golive.obs.startStreamingButton")}
      </strong>
    ),
  };
}

const START: Record<
  Exclude<StartStep, "byHand" | "fix">,
  { tone: BarTone; title: MessageKey; body: MessageKey }
> = {
  entering: {
    tone: "busy",
    title: "golive.start.entering",
    body: "golive.start.entering.detail",
  },
  openingObs: {
    tone: "busy",
    title: "golive.start.opening",
    body: "golive.start.opening.detail",
  },
  picture: {
    tone: "busy",
    title: "golive.start.picture",
    body: "golive.start.picture.detail",
  },
  elsewhere: {
    tone: "warn",
    title: "golive.start.elsewhere",
    body: "golive.start.elsewhere.detail",
  },
  refused: {
    tone: "warn",
    title: "golive.start.refused",
    body: "golive.start.refused.detail",
  },
  late: {
    tone: "warn",
    title: "golive.start.late",
    body: "golive.start.late.detail",
  },
};

function Starting({ live, need, onSetup }: BarProps) {
  const { t } = useI18n();
  const { app, name } = useEncoder();
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const obsStart = useStore((s) => s.obsStart);
  const autoStart = useStore((s) => s.config!.settings.autoStartObs);
  const stopping = useStore((s) => s.stopping);
  const fix = useObsFix(need, onSetup);
  const button = useObsButton();
  const step = startStep({
    ingestLive,
    obsStart,
    late: live.late,
    need,
    autoStart,
  });
  const setup = { label: t("golive.obs.setup", { app: name }), run: onSetup };
  const action =
    step === "elsewhere"
      ? { label: t("golive.bar.pointAndGo"), run: live.pointAndStream }
      : step === "late" || step === "fix"
        ? (fix.action ?? setup)
        : step === "refused"
          ? setup
          : null;
  return (
    <>
      {step === "byHand" ? (
        <BarText
          tone="busy"
          title={
            app === "obs"
              ? rich(t, "golive.start.byHand", button)
              : t("golive.start.byHand.other", { app: name })
          }
        >
          {t("golive.start.byHand.detail")}
        </BarText>
      ) : step === "fix" ? (
        <BarText tone="warn" title={fix.title}>
          {fix.body}
        </BarText>
      ) : (
        <BarText tone={START[step].tone} title={t(START[step].title)}>
          {step === "refused"
            ? rich(t, START[step].body, button)
            : (step === "late" && fix.why) ||
              t(START[step].body, { app: name })}
        </BarText>
      )}
      {action && (
        <Button
          variant="primary"
          loading={live.fixing || fix.busy}
          disabled={stopping}
          onClick={() => void action.run()}
        >
          {action.label}
        </Button>
      )}
      <Button
        variant="outline"
        loading={stopping}
        onClick={() => void live.cancel()}
      >
        {t("golive.cancel")}
      </Button>
    </>
  );
}

function Rehearsing({ need, onSetup }: Omit<BarProps, "live">) {
  const { t } = useI18n();
  const { app, name } = useEncoder();
  const report = useStore((s) => s.rehearsal);
  const cancel = useStore((s) => s.cancelRehearsal);
  const pasted = useStore((s) => s.config!.settings.obsManual);
  const button = useObsButton();
  const wait = rehearsalWait(report, need, pasted);
  // It goes on by itself once OBS can send the picture here.
  const fix = useObsFix(need, onSetup);
  return (
    <>
      <BarText
        tone={wait === "fix" ? "warn" : "busy"}
        title={
          wait === "fix"
            ? fix.title
            : wait !== "byHand"
              ? t("golive.rehearsal.running")
              : app === "obs"
                ? rich(t, "golive.start.byHand", button)
                : t("golive.start.byHand.other", { app: name })
        }
      >
        {wait === "fix"
          ? fix.body
          : wait === null
            ? t("golive.rehearsal.left", { seconds: report?.secondsLeft ?? 0 })
            : t("golive.rehearsal.waiting", { app: name })}
      </BarText>
      {wait === "fix" && fix.action && (
        <Button
          {...BESIDE}
          variant="primary"
          loading={fix.busy}
          onClick={fix.action.run}
        >
          {fix.action.label}
        </Button>
      )}
      <Button
        {...BESIDE}
        variant="outline"
        onClick={() =>
          void cancel().catch((error) => toast.error(errMsg(error)))
        }
      >
        <Square className="size-4" /> {t("components.rehearsal.stop")}
      </Button>
    </>
  );
}

const REHEARSED = {
  passed: "ok",
  /** The picture arrived, and none of the platforms can take a test. */
  local: "ok",
  noted: "warn",
  silent: "warn",
  failed: "bad",
  noPicture: "bad",
} as const;

function rehearsedAs(report: RehearsalReport): keyof typeof REHEARSED {
  const verdict = rehearsalVerdict(report);
  if (verdict === "noSignal") return "noPicture";
  if (verdict === "failed") return "failed";
  if (!report.hasAudio) return "silent";
  if (verdict === "passedWithNotes") return "noted";
  return report.targets.some(rehearsalTested) ? "passed" : "local";
}

function Rehearsed({
  live,
  need,
  onSetup,
  report,
}: BarProps & { report: RehearsalReport }) {
  const { t, tp } = useI18n();
  const { name } = useEncoder();
  const clear = useStore((s) => s.clearRehearsal);
  const stuck = useReadiness().ready.length === 0;
  const fix = useObsFix(need, onSetup);
  const as = rehearsedAs(report);
  // What is wrong with OBS says more than that its picture did not come.
  const wrong = as === "noPicture" && !obsQuiet(need) ? fix : null;
  return (
    <>
      <BarText
        tone={REHEARSED[as]}
        title={
          wrong?.title ??
          (as === "failed"
            ? tp(
                "golive.rehearsal.failed",
                report.targets.filter(rehearsalFailed).length,
              )
            : t(`golive.rehearsal.${as}`))
        }
        picture={
          report.thumbnail
            ? {
                src: report.thumbnail,
                alt: t("components.rehearsal.frame.alt"),
              }
            : undefined
        }
      >
        {wrong?.body ??
          t(
            as === "local" && stuck
              ? "golive.bar.fixAbove"
              : `golive.rehearsal.${as}.body`,
            { app: name },
          )}
      </BarText>
      <RehearseButton again />
      {as === "noPicture" ? (
        <>
          <Button
            variant="primary"
            loading={fix.busy}
            onClick={fix.action?.run ?? onSetup}
          >
            {fix.action?.label ?? t("golive.obs.setup", { app: name })}
          </Button>
          <CloseButton onClick={clear} />
        </>
      ) : (
        <GoButton live={live} disabled={stuck} />
      )}
    </>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <IconButton label={t("golive.bar.close")} onClick={onClick}>
      <X className="size-5" />
    </IconButton>
  );
}

/** GO LIVE was pressed, and OBS would not send the picture here. */
function AskObs({ live, need, onSetup }: BarProps) {
  const t = useT();
  const fix = useObsFix(need, onSetup);
  return (
    <>
      <BarText tone="warn" title={fix.title}>
        {fix.body}
      </BarText>
      <Button variant="ghost" onClick={live.goAnyway}>
        {t("golive.bar.goAnyway")}
      </Button>
      <Button
        variant="primary"
        loading={fix.busy}
        onClick={() =>
          need === "point" ? live.pointAndGo() : fix.action?.run()
        }
      >
        {need === "point" ? t("golive.bar.pointAndGo") : fix.action?.label}
      </Button>
      <CloseButton onClick={live.closeWarning} />
    </>
  );
}

function StillOpen({ live, still }: { live: GoLive; still: Dropped }) {
  const i18n = useI18n();
  const { t, locale } = i18n;
  const dropped = still.dropped!;
  const provider = accountProvider(dropped.platform)!;
  return (
    <>
      <BarText
        tone="back"
        title={t("golive.dropped.title", {
          platform: locale === "pt-BR" ? provider.pt.of : provider.name,
        })}
      >
        {droppedText(dropped, i18n)}
      </BarText>
      <div className="flex">
        <Button
          variant="ghost"
          className="px-3"
          loading={still.ending}
          onClick={() => void still.end()}
        >
          {t("golive.dropped.end")}
        </Button>
        <Button
          variant="ghost"
          className="px-3"
          disabled={still.ending}
          onClick={() => live.go(false)}
        >
          {t("golive.dropped.another")}
        </Button>
      </div>
      <Button
        variant="tomato"
        size="lg"
        className="px-5"
        disabled={still.ending}
        onClick={() => live.go(true)}
      >
        <RotateCcw className="size-5" /> {t("golive.dropped.back")}
      </Button>
    </>
  );
}

function Ready({
  live,
  need,
  onSetup,
  topic,
  upload,
}: BarProps & {
  topic:
    | "updating"
    | "noPlatform"
    | "noKey"
    | "someNoKey"
    | "obs"
    | "slowInternet"
    | "ready"
    // Drawn by the error bar.
    | "failed";
  upload: ReturnType<typeof useUpload>;
}) {
  const { t, tp, fmt } = useI18n();
  const { ready, pending } = useReadiness();
  const names = useNames(pending);
  const fix = useObsFix(need, onSetup);
  const stuck =
    topic === "updating" || topic === "noPlatform" || topic === "noKey";

  if (topic === "obs")
    return (
      <>
        <BarText tone={need === "opens" ? "quiet" : "warn"} title={fix.title}>
          {fix.body}
        </BarText>
        {need === "opens" ? (
          <RehearseButton />
        ) : (
          fix.action && (
            <Button
              {...BESIDE}
              variant="outline"
              loading={fix.busy}
              onClick={fix.action.run}
            >
              {fix.action.label}
            </Button>
          )
        )}
        <GoButton live={live} />
      </>
    );

  const onlyKeys = pending.every(({ issues }) =>
    issues.every((issue) => issue === "noKey"),
  );
  const uses =
    upload.have !== null &&
    t("golive.bar.readyUpload", {
      need: fmt.dec(upload.need, 1),
      have: fmt.num(upload.have),
    });
  const text: { tone: BarTone; title: string; detail: string } =
    topic === "updating"
      ? {
          tone: "busy",
          title: t("golive.bar.updating"),
          detail: t("golive.bar.updating.detail"),
        }
      : topic === "noPlatform"
        ? {
            tone: "warn",
            title: t("golive.bar.noPlatform"),
            detail: t("golive.bar.noPlatform.detail"),
          }
        : topic === "noKey" || topic === "someNoKey"
          ? {
              tone: "warn",
              title: t(
                `golive.bar.${onlyKeys ? "noKey" : "needs"}.${pending.length === 1 ? "one" : "other"}`,
                { names },
              ),
              detail:
                topic === "noKey"
                  ? t("golive.bar.fixAbove")
                  : tp("golive.bar.others", ready.length),
            }
          : topic === "slowInternet"
            ? {
                tone: "warn",
                title: t("golive.bar.readyTight"),
                detail: uses || "",
              }
            : {
                tone: "ok",
                title: t("golive.bar.ready"),
                detail: [tp("golive.bar.readyCount", ready.length), uses]
                  .filter(Boolean)
                  .join(" · "),
              };
  return (
    <>
      <BarText tone={text.tone} title={text.title}>
        {text.detail}
      </BarText>
      <RehearseButton disabled={topic === "updating"} />
      <GoButton live={live} disabled={stuck} />
    </>
  );
}
