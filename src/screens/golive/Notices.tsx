import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  HardDrive,
  ImageOff,
  Smartphone,
  Unplug,
  Video,
  VolumeX,
} from "lucide-react";
import { Modal } from "../../components/Modal";
import { NoticeLine } from "../../components/NoticeLine";
import { OpenGameNotice } from "../../components/OpenGame";
import { usePause } from "../../components/pauseSession";
import { Button } from "../../components/ui";
import { useObsFix } from "../../components/useObsFix";
import { api } from "../../lib/api";
import { closeDeckOffer, deckOfferDue } from "../../lib/deckOffer";
import { useI18n, useT, type MessageKey } from "../../lib/i18n";
import { runWhenIdle } from "../../lib/idle";
import { attention, useAttention } from "../../lib/liveAttention";
import { coversLoss } from "../../lib/livePause";
import { liveTitles } from "../../lib/lives";
import type { ObsNeed } from "../../lib/obsNeed";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { SessionMeta } from "../../lib/types";
import { useEncoder } from "../../lib/useEncoder";
import { leavingTitle, useLeaving } from "../../lib/useLeaving";
import { errMsg } from "../../lib/utils";

const DeckStep = lazy(() =>
  import("../../components/setup/DeckStep").then((m) => ({
    default: m.DeckStep,
  })),
);

/** What is wrong with the live right now, and nothing once it is over. */
export function LiveNotices({
  need,
  onSetup,
}: {
  need: ObsNeed;
  onSetup: () => void;
}) {
  const t = useT();
  const signalLost = useStore((s) =>
    Object.values(s.snapshot.targets).some((x) => x.state === "signal-lost"),
  );
  const covered = useStore((s) => coversLoss(s.snapshot));
  const paused = useStore((s) => s.snapshot.forcedBrb ?? false);
  const stuck = usePause((s) => s.stuck);
  const noVertical = useStore(
    ({ snapshot }) =>
      !!snapshot.ingestLive && snapshot.verticalIngestLive === false,
  );
  const issues = useAttention((s) => s.issues);
  const wrong = issues.find(
    (issue): issue is typeof issue & { kind: keyof typeof WRONG } =>
      issue.kind in WRONG && !issue.dismissed,
  );
  return (
    <>
      {signalLost || covered ? (
        <SignalLost need={need} onSetup={onSetup}>
          {t(
            !covered
              ? "golive.signalLost.body"
              : paused
                ? "golive.signalLost.paused"
                : "golive.signalLost.covered",
          )}
        </SignalLost>
      ) : stuck ? (
        <NoticeLine
          tone="bad"
          icon={ImageOff}
          title={t("golive.brb.stuck.title")}
        >
          {t("golive.brb.stuck.body")}
        </NoticeLine>
      ) : (
        wrong && (
          <NoticeLine
            tone="bad"
            icon={WRONG[wrong.kind].icon}
            title={t(WRONG[wrong.kind].title)}
            actions={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => attention({ type: "dismiss", key: wrong.key })}
              >
                {t("golive.watch.dismiss")}
              </Button>
            }
          >
            {t(WRONG[wrong.kind].body)}
          </NoticeLine>
        )
      )}
      {noVertical && (
        <NoticeLine
          tone="warn"
          icon={Smartphone}
          title={t("golive.verticalIngest.title")}
        >
          {t("golive.verticalIngest.body")}
        </NoticeLine>
      )}
      <OpenGameNotice />
    </>
  );
}

const WRONG = {
  blackScreen: {
    icon: ImageOff,
    title: "golive.blackScreen.title",
    body: "golive.blackScreen.body",
  },
  frozenScreen: {
    icon: Video,
    title: "golive.frozen.title",
    body: "golive.frozen.body",
  },
  silentAudio: {
    icon: VolumeX,
    title: "golive.silent.title",
    body: "golive.silent.body",
  },
} satisfies Record<
  string,
  { icon: typeof Video; title: MessageKey; body: MessageKey }
>;

function SignalLost({
  need,
  onSetup,
  children,
}: {
  need: ObsNeed;
  onSetup: () => void;
  /** What viewers see meanwhile. */
  children: string;
}) {
  const t = useT();
  const { app, name } = useEncoder();
  const fix = useObsFix(need, onSetup);
  const [asking, setAsking] = useState(false);
  // OBS is left alone while the live goes well, so its last answer may be hours old.
  useEffect(() => {
    void useStore.getState().runObsCheck(true);
  }, []);
  const streamAgain = async () => {
    setAsking(true);
    try {
      await useStore.getState().resumeObsStream();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setAsking(false);
    }
  };
  const action =
    fix.action ??
    (app === "obs"
      ? {
          label: t("golive.signalLost.cta"),
          run: () => void streamAgain(),
        }
      : { label: t("golive.obs.setup", { app: name }), run: onSetup });
  return (
    <NoticeLine
      tone="bad"
      icon={Unplug}
      title={t("golive.signalLost.title")}
      actions={
        <Button
          variant="primary"
          size="sm"
          loading={asking || fix.busy}
          onClick={action.run}
        >
          {action.label}
        </Button>
      }
    >
      {children}
    </NoticeLine>
  );
}

/** What is worth knowing before the live. */
export function IdleNotices() {
  return (
    <>
      <OpenGameNotice />
      <DeckOffer />
      <LeavingRecordings />
    </>
  );
}

function DeckOffer() {
  const t = useT();
  const enabled = useStore((s) => s.config?.settings.deckEnabled ?? false);
  // After a live that fell, the only subject is getting back on air.
  const calm = useStore((s) => s.snapshot.state === "stopped");
  const [offered, setOffered] = useState(() => deckOfferDue(enabled));
  const [open, setOpen] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const answer = (accepted: boolean) => {
    closeDeckOffer();
    setOffered(false);
    setOpen(accepted);
  };
  return (
    <>
      {offered && calm && (
        <NoticeLine
          tone="brass"
          icon={Smartphone}
          title={t("golive.deckOffer.title")}
          actions={
            <>
              <Button variant="ghost" size="sm" onClick={() => answer(false)}>
                {t("components.setup.deck.notNow")}
              </Button>
              <Button variant="primary" size="sm" onClick={() => answer(true)}>
                {t("golive.deckOffer.cta")}
              </Button>
            </>
          }
        />
      )}
      {open && (
        <Modal
          title={t("components.setup.deck.title")}
          onClose={() => setOpen(false)}
          className="max-w-3xl rounded-xl bg-bg pop"
          initialFocusRef={title}
        >
          <div className="p-6">
            <Suspense>
              <DeckStep titleRef={title} />
            </Suspense>
            <div className="mt-5 flex justify-end">
              <Button variant="primary" onClick={() => setOpen(false)}>
                {t("encoding.close")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Going live is what removes old recordings, so the warning belongs next to that button. */
function LeavingRecordings() {
  const i18n = useI18n();
  const { t, fmt } = i18n;
  const requestNavigate = useStore((s) => s.requestNavigate);
  const [sessions, setSessions] = useState<SessionMeta[] | null>(null);
  const [titles, setTitles] = useState<ReadonlyMap<string, string>>();
  const load = useCallback(() => {
    void (async () => {
      const found = await api.listSessions(t);
      setSessions(found);
      if (found.some((session) => session.leaving))
        setTitles(liveTitles(await api.listLives(t)));
    })()
      // The list of lives shows the same warning and its own error.
      .catch(() => {});
  }, [t]);
  useEffect(() => runWhenIdle(load), [load]);
  const { leaving, busy, keep, allow } = useLeaving(sessions, load);
  if (leaving.length === 0) return null;
  const [first] = leaving;
  const single = leaving.length === 1;
  const about: ReactNode = single && titles?.get(first.id);
  return (
    <NoticeLine
      tone="warn"
      icon={HardDrive}
      title={`${leavingTitle(leaving, i18n)}.`}
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={allow}>
            {t(single ? "lives.leaving.allow" : "lives.leaving.allowMany")}
          </Button>
          {single ? (
            <Button
              variant="primary"
              size="sm"
              loading={busy === first.id}
              aria-label={t("lives.leaving.keep.aria", {
                day: fmt.day(first.startedAt),
              })}
              onClick={() => void keep(first.id)}
            >
              {t("lives.leaving.keep")}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => requestNavigate("reports")}
            >
              {t("golive.leaving.see")}
            </Button>
          )}
        </>
      }
    >
      {about}
    </NoticeLine>
  );
}
