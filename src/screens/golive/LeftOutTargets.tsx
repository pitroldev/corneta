import { memo, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { Screen } from "../../components/Sidebar";
import { Button, PlatformGlyph } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { leftOutTargets } from "../../lib/liveTargets";
import { platformName } from "../../lib/platforms";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { useReadinessContext } from "../../lib/useReadiness";
import { cn, errMsg } from "../../lib/utils";
import { issueText } from "../../lib/validation";

/** Platforms this live left out, each one click away from joining it. */
export const LeftOutTargets = memo(function LeftOutTargets({
  onNavigate,
}: {
  onNavigate?: (s: Screen) => void;
}) {
  const t = useT();
  const signature = useStore((s) => s.targetsSignature);
  const targets = useStore((s) => s.config?.targets);
  const joinTarget = useStore((s) => s.joinTarget);
  const ctx = useReadinessContext();
  const [joining, setJoining] = useState<ReadonlySet<string>>(new Set());
  const rows = useMemo(
    () => leftOutTargets(signature, targets ?? [], ctx),
    [signature, targets, ctx],
  );
  if (rows.length === 0) return null;

  const join = async (id: string) => {
    setJoining((ids) => new Set(ids).add(id));
    try {
      await joinTarget(id);
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setJoining((ids) => new Set([...ids].filter((other) => other !== id)));
    }
  };

  return (
    <ul
      className={cn(
        "grid gap-2",
        rows.length > 1 && "@min-[44rem]:grid-cols-2",
      )}
    >
      {rows.map(({ target, issues }) => {
        const name = target.name || platformName(target.platformId, t);
        const busy = joining.has(target.id);
        return (
          <li
            key={target.id}
            className="flex items-center gap-3 rounded-lg border-2 border-dashed border-border bg-surface px-3.5 py-3"
          >
            <PlatformGlyph id={target.platformId} size={36} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate font-display font-bold">{name}</div>
              <div
                className={cn(
                  "text-xs",
                  issues.length ? "font-semibold text-warn" : "text-ink-muted",
                )}
              >
                {issues.length ? issueText(issues[0], t) : t("golive.join.out")}
              </div>
            </div>
            {issues.length ? (
              <Button
                size="sm"
                onClick={() => {
                  useStore.setState({ targetFocus: target.id });
                  onNavigate?.("platforms");
                }}
              >
                {t("golive.destinations.fix")}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                loading={busy}
                onClick={() => void join(target.id)}
                aria-label={t("golive.join.aria", { name })}
                title={t("golive.join.title")}
              >
                {!busy && <Plus className="size-4" aria-hidden />}
                {t(busy ? "golive.join.busy" : "golive.join.cta")}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
});
