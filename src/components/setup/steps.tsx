import { useEffect, useRef, useState } from "react";
import { m } from "framer-motion";
import { Check } from "lucide-react";
import { useStore } from "../../lib/store";
import { destinationAccount } from "../../lib/connectAccount";
import { addressSource, platformName, presetOf } from "../../lib/platforms";
import { comesWithAccount } from "../../lib/readiness";
import { useEncoder } from "../../lib/useEncoder";
import { useReadiness, useReadinessContext } from "../../lib/useReadiness";
import { useFocusRescue } from "../../lib/useFocusRescue";
import { cn } from "../../lib/utils";
import { useI18n, useT } from "../../lib/i18n";
import type { Target } from "../../lib/types";
import { useLoginReady } from "../../platforms/ui";
import { PlatformAccess } from "../../screens/platforms/PlatformAccess";
import { ObsSetupPanel } from "../ObsSetup";
import { RehearsalPanel } from "../Rehearsal";
import { QuickConnect } from "../platforms/TargetConnect";
import { PlatformGlyph } from "../ui";

export function StepHeader({
  kicker,
  title,
  lead,
  titleRef,
  badge,
}: {
  kicker?: string;
  title: string;
  lead?: string;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  /** Sits beside the title rather than above it, so the step still fits the default window. */
  badge?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start gap-5">
      {badge}
      <div className="min-w-0 flex-1">
        {kicker && (
          <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-brass">
            {kicker}
          </div>
        )}
        <h2
          ref={titleRef}
          tabIndex={-1}
          className="text-4xl leading-none outline-none"
        >
          {title}
        </h2>
        {lead && (
          <p className="mt-2.5 max-w-2xl text-balance text-base text-ink-muted">
            {lead}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- Connect ---------- */

const cardEntrance = (i: number) => ({
  delay: 0.04 + i * 0.05,
  duration: 0.2,
  ease: "easeOut" as const,
});

/** What each marked platform needs before it can receive the live. */
export function ConnectStep({
  titleRef,
}: {
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { t, tp } = useI18n();
  const list = useStore((s) => s.config!.targets);
  const signIn = useLoginReady();
  const targets = list.filter(({ enabled }) => enabled);
  const byAccount = targets.some(({ platformId }) => {
    const account = destinationAccount(platformId);
    return !!account && signIn[account];
  });
  return (
    <div>
      <StepHeader
        title={tp("components.setup.connect.title", targets.length)}
        lead={byAccount ? t("components.setup.connect.lead") : undefined}
        titleRef={titleRef}
      />
      {/* One platform per row: its sign-in or key field needs the full width, not half of it. */}
      <div className="flex flex-col gap-3">
        {targets.map((target, i) => (
          <m.div
            key={target.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={cardEntrance(i)}
          >
            <ConnectCard target={target} />
          </m.div>
        ))}
      </div>
    </div>
  );
}

function ConnectCard({ target }: { target: Target }) {
  const t = useT();
  const targets = useStore((s) => s.config!.targets);
  const r = useReadiness();
  const ctx = useReadinessContext();
  const { id, platformId } = target;
  const preset = presetOf(platformId);
  // An address only the streamer has can still be wrong after it is typed, so it stays in reach.
  const byHand = addressSource(preset) === "streamer";
  const ready = r.ready.some((x) => x.id === id);
  const [justReady, setJustReady] = useState(false);
  const wasReady = useRef(ready);
  useEffect(() => {
    if (ready && !wasReady.current) setJustReady(true);
    wasReady.current = ready;
  }, [ready]);
  const cardRef = useFocusRescue<HTMLDivElement>();

  return (
    <div
      ref={cardRef}
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border-2 bg-surface px-5 py-4 transition-colors duration-300",
        ready ? "border-ok/60" : "border-transparent",
      )}
    >
      <div className="flex min-w-52 flex-1 items-center gap-3">
        <span className="relative shrink-0">
          <PlatformGlyph id={platformId} size={40} />
          {ready && (
            <m.span
              initial={justReady ? { scale: 0, rotate: -30 } : false}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 480, damping: 18 }}
              className="absolute -bottom-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ok text-night ring-2 ring-surface"
            >
              <Check className="size-3" strokeWidth={3.6} />
            </m.span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-lg font-extrabold leading-tight">
            {target.name.trim() || platformName(platformId, t)}
          </div>
          {ready ? (
            // Saving with Enter lands here, so a repeated Enter presses nothing.
            <p
              data-focus-first=""
              tabIndex={-1}
              className="-mx-1 w-fit rounded-sm px-1 text-sm text-ink"
            >
              {comesWithAccount(target, targets, ctx)
                ? t("components.setup.platforms.readyAuto")
                : t("components.setup.platforms.ready")}
            </p>
          ) : (
            preset.experimental && (
              <p className="text-sm text-ink-faint">
                {t("platforms.experimental")}
              </p>
            )
          )}
        </div>
      </div>
      {byHand ? (
        <div className="flex w-full flex-col gap-4">
          <PlatformAccess target={target} />
        </div>
      ) : (
        !ready && (
          <QuickConnect
            target={target}
            chatBridge={false}
            // The controls of every row start at the same x and read as one column.
            className="w-80 max-w-full"
          />
        )
      )}
    </div>
  );
}

/* ---------- OBS ---------- */

export function ObsStep({
  titleRef,
}: {
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const t = useT();
  // The step is named after the program the streamer uses.
  const { app } = useEncoder();
  return (
    <div>
      <StepHeader
        title={t(
          app === "obs"
            ? "components.setup.obs.title"
            : app === "streamlabs"
              ? "components.setup.obs.title.streamlabs"
              : "components.setup.obs.title.other",
        )}
        lead={t(
          app === "obs"
            ? "components.setup.obs.lead"
            : "components.setup.obs.lead.byHand",
        )}
        titleRef={titleRef}
      />
      <ObsSetupPanel />
    </div>
  );
}

/* ---------- Rehearsal ---------- */

export function RehearsalStep({
  titleRef,
  onFixObs,
}: {
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  onFixObs: () => void;
}) {
  const t = useT();
  return (
    <div>
      <StepHeader
        title={t("components.setup.rehearsal.title")}
        lead={t("components.setup.rehearsal.lead")}
        titleRef={titleRef}
      />
      <RehearsalPanel onFixObs={onFixObs} />
    </div>
  );
}
