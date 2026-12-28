import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { PlatformPicker } from "../../components/platforms/PlatformPicker";
import { useConnectLine } from "../../components/platforms/useConnectLine";
import { MenuItem, Popup } from "../../components/Popup";
import { Button, IconButton, PlatformGlyph } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { leftOutTargets, type LeftOutTarget } from "../../lib/liveTargets";
import { platformName } from "../../lib/platforms";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { useReadinessContext } from "../../lib/useReadiness";
import { cn, errMsg } from "../../lib/utils";

/** Another platform joins without taking the others off the air. */
export function AddPlatform({ slim }: { slim: boolean }) {
  const t = useT();
  const signature = useStore((s) => s.targetsSignature);
  const targets = useStore((s) => s.config!.targets);
  const joinTarget = useStore((s) => s.joinTarget);
  const addTarget = useStore((s) => s.addTarget);
  const context = useReadinessContext();
  const out = useMemo(
    () => leftOutTargets(signature, targets, context),
    [signature, targets, context],
  );
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const row = out.find(({ target }) => target.id === chosen);

  const join = async ({ target }: LeftOutTarget) => {
    const name = target.name || platformName(target.platformId, t);
    setChosen(target.id);
    setJoining(true);
    try {
      await joinTarget(target.id);
      toast.success(t("golive.row.joined", { name }));
      setChosen(null);
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setJoining(false);
    }
  };
  const choose = (one: LeftOutTarget) =>
    one.issues.length > 0 ? setChosen(one.target.id) : void join(one);

  const look = (
    <>
      <Plus className="size-4" /> {t("golive.row.add")}
    </>
  );
  return (
    <>
      {row && (
        <JoiningRow
          key={row.target.id}
          row={row}
          slim={slim}
          busy={joining}
          onJoin={() => void join(row)}
          onLeaveOut={() => setChosen(null)}
        />
      )}
      {!row && (
        <div className={slim ? "mt-1" : "mt-2"}>
          {out.length === 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setPicking(true)}>
              {look}
            </Button>
          ) : (
            <Popup
              menu
              align="start"
              label={t("golive.row.add")}
              trigger={(props) => (
                <Button variant="ghost" size="sm" {...props}>
                  {look}
                </Button>
              )}
            >
              {out.map((one) => (
                <MenuItem key={one.target.id} onClick={() => choose(one)}>
                  <span className="flex items-center gap-2.5">
                    <PlatformGlyph id={one.target.platformId} size={22} />
                    {one.target.name || platformName(one.target.platformId, t)}
                  </span>
                </MenuItem>
              ))}
              <MenuItem icon={Plus} onClick={() => setPicking(true)}>
                {t("golive.row.add.other")}
              </MenuItem>
            </Popup>
          )}
        </div>
      )}
      {picking && (
        <PlatformPicker
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false);
            setChosen(addTarget(id) ?? null);
          }}
        />
      )}
    </>
  );
}

/** Joins as soon as what it lacks is solved. */
function JoiningRow({
  row: { target, issues },
  slim,
  busy,
  onJoin,
  onLeaveOut,
}: {
  row: LeftOutTarget;
  slim: boolean;
  busy: boolean;
  onJoin: () => void;
  onLeaveOut: () => void;
}) {
  const t = useT();
  const { lacks, action, panel } = useConnectLine(target, issues);
  const name = target.name || platformName(target.platformId, t);
  return (
    <div
      role="group"
      aria-label={name}
      className="mt-2 rounded-lg border-2 border-dashed border-border bg-surface"
    >
      <div
        className={cn(
          "flex items-center gap-2.5 py-2 pl-3.5 pr-1.5",
          slim ? "min-h-14" : "min-h-16",
        )}
      >
        <PlatformGlyph id={target.platformId} size={slim ? 32 : 36} />
        <div className="min-w-0 flex-1 pl-1.5">
          <p className="truncate font-display text-[17px] font-bold leading-tight">
            {name}
          </p>
          <p
            className={cn(
              "text-[13px]",
              lacks ? "font-semibold text-warn" : "text-ink-muted",
            )}
          >
            {lacks ?? t("golive.join.out")}
          </p>
        </div>
        {lacks ? (
          action
        ) : (
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            title={t("golive.join.title")}
            onClick={onJoin}
          >
            {t(busy ? "golive.join.busy" : "golive.join.cta")}
          </Button>
        )}
        <IconButton
          label={t("golive.row.leaveOut")}
          disabled={busy}
          onClick={onLeaveOut}
        >
          <X className="size-4" />
        </IconButton>
      </div>
      {panel && <div className="px-3.5 pb-3">{panel}</div>}
    </div>
  );
}
