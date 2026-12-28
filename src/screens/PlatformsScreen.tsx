import { Fragment, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { PlatformPicker } from "../components/platforms/PlatformPicker";
import { useQuickConnectCheck } from "../components/platforms/TargetConnect";
import { Button, EmptyState } from "../components/ui";
import { idsOf, placeOf } from "../lib/configOps";
import { useT } from "../lib/i18n";
import { targetBlockers } from "../lib/readiness";
import { removePlatform, type RemovedPlatform } from "../lib/removal";
import { EMPTY_TARGETS, useStore } from "../lib/store";
import type { PlatformId } from "../lib/types";
import { useReadiness, useReadinessContext } from "../lib/useReadiness";
import type { TargetIssue } from "../lib/validation";
import { PlatformRow } from "./platforms/PlatformRow";
import { ProfilePicker, useCreateProfile } from "./platforms/Profiles";
import { useSorting } from "./platforms/useSorting";

const NO_ISSUES: readonly TargetIssue[] = [];

export function PlatformsScreen() {
  const t = useT();
  const targets = useStore((s) => s.config?.targets ?? EMPTY_TARGETS);
  const profiles = useStore((s) => s.config?.profiles.length ?? 0);
  const onAir = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const addTarget = useStore((s) => s.addTarget);
  const profileId = useStore((s) => s.config?.activeProfileId);
  const { pending } = useReadiness();
  const context = useReadinessContext();
  const quickIsEnough = useQuickConnectCheck();
  const { shown, grab } = useSorting(targets);
  const [picking, setPicking] = useState(false);
  const [naming, setNaming] = useState(false);
  // Another screen can send the streamer here to solve a platform.
  const [arrived, setArrived] = useState(
    () => useStore.getState().targetFocus ?? null,
  );
  const [opened, setOpened] = useState(() =>
    arrived ? { id: arrived, focused: true } : null,
  );
  useEffect(() => useStore.setState({ targetFocus: null }), []);
  const [removed, setRemoved] = useState<RemovedPlatform | null>(null);
  const line = useRef(removed);
  const holdPlace = (next: RemovedPlatform | null) => {
    line.current = next;
    setRemoved(next);
  };
  useEffect(
    () => () => {
      line.current?.leaveList();
      holdPlace(null);
    },
    [profileId],
  );
  const createProfile = useCreateProfile(() => setNaming(true));

  const pick = (platformId: PlatformId) => {
    setPicking(false);
    const id = addTarget(platformId);
    const all = useStore.getState().config?.targets ?? [];
    const target = all.find((one) => one.id === id);
    if (!target) return;
    setArrived(target.id);
    // Signing in or pasting the key happens in the line itself; anything else is inside.
    const issues = targetBlockers(target, all, context);
    setOpened(
      quickIsEnough(target, issues) ? null : { id: target.id, focused: true },
    );
  };
  const undo = removed && (
    <UndoRemoval
      key={removed.target.id}
      removed={removed}
      onUndo={() => {
        removed.bringBack();
        holdPlace(null);
      }}
    />
  );
  const undoAt = removed
    ? placeOf(removed.target.id, removed.order, idsOf(shown))
    : -1;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header>
        <div className="flex min-h-10 items-center justify-between gap-4">
          <h2 className="text-3xl">{t("platforms.title")}</h2>
          {targets.length > 0 && (
            <Button variant="primary" onClick={() => setPicking(true)}>
              <Plus className="size-4" strokeWidth={2.6} aria-hidden />
              {t("platforms.add")}
            </Button>
          )}
        </div>
        {onAir && (
          <p className="mt-1 text-sm text-ink-muted">{t("core.onAir.next")}</p>
        )}
      </header>

      <ProfilePicker naming={naming} onNaming={setNaming} />

      <ul className="flex flex-col gap-3 empty:hidden">
        {shown.map((target, at) => (
          <Fragment key={target.id}>
            {undoAt === at && undo}
            <PlatformRow
              target={target}
              issues={
                pending.find((one) => one.target.id === target.id)?.issues ??
                NO_ISSUES
              }
              arrived={arrived === target.id}
              open={opened?.id === target.id}
              focused={opened?.id === target.id && opened.focused}
              onOpen={(open) =>
                setOpened(open ? { id: target.id, focused: false } : null)
              }
              onFix={() => setOpened({ id: target.id, focused: true })}
              onGrab={(event) => grab(event, target.id)}
              onRemove={() => {
                const next = removePlatform(target.id, t);
                if (!next) return;
                removed?.leaveList();
                holdPlace(next);
              }}
            />
          </Fragment>
        ))}
        {undoAt === shown.length && undo}
      </ul>

      {targets.length === 0 ? (
        <EmptyState
          title={t("platforms.empty.title")}
          action={
            <Button
              variant="primary"
              size="lg"
              onClick={() => setPicking(true)}
            >
              <Plus className="size-5" strokeWidth={2.6} aria-hidden />
              {t("platforms.empty.cta")}
            </Button>
          }
        >
          {t("platforms.empty.body")}
        </EmptyState>
      ) : (
        profiles === 1 && (
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            title={t("platforms.profile.about")}
            onClick={createProfile}
          >
            <Plus className="size-4" aria-hidden />
            {t("platforms.profile.create")}
          </Button>
        )
      )}

      {picking && (
        <PlatformPicker onPick={pick} onClose={() => setPicking(false)} />
      )}
    </div>
  );
}

/** Holds the place of a platform that has just left the list. */
function UndoRemoval({
  removed: { target, name },
  onUndo,
}: {
  removed: RemovedPlatform;
  onUndo: () => void;
}) {
  const t = useT();
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // It takes over from the button that removed, but not from a profile switched on the way back.
    if (document.activeElement === document.body)
      row.current?.querySelector("button")?.focus();
  }, []);
  return (
    <li
      ref={row}
      className="flex min-h-[52px] items-center gap-3 rounded-lg bg-surface-2 py-2 pl-4 pr-2 text-sm"
    >
      <span role="status" className="min-w-0 flex-1">
        {t(target.hasKey ? "platforms.removed.withKey" : "platforms.removed", {
          name,
        })}
      </span>
      <Button variant="primary" size="sm" onClick={onUndo}>
        {t("core.undo")}
      </Button>
    </li>
  );
}
