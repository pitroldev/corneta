import { useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { useConnectLine } from "../../components/platforms/useConnectLine";
import { PlatformPicker } from "../../components/platforms/PlatformPicker";
import { Button, PlatformGlyph, Toggle } from "../../components/ui";
import {
  lineFacts,
  titleAccount,
  type LineFact,
} from "../../lib/destinationLine";
import { useI18n, useT, type I18n } from "../../lib/i18n";
import { platformName } from "../../lib/platforms";
import { useStore } from "../../lib/store";
import type { RehearsalReport, Target } from "../../lib/types";
import { useReadiness, useReadinessContext } from "../../lib/useReadiness";
import { cn } from "../../lib/utils";
import type { TargetIssue } from "../../lib/validation";
import { ACCOUNT_PLATFORMS } from "../../platforms";
import { OwnInfo } from "./OwnInfo";
import { rehearsalLine, type LineTone } from "./rehearsalLine";

const NO_ISSUES: readonly TargetIssue[] = [];

function factText(fact: LineFact, { t, tp }: Pick<I18n, "t" | "tp">): string {
  switch (fact.kind) {
    case "portrait":
      return t(fact.split ? "golive.line.split" : "golive.line.portrait");
    case "title":
      return t(`golive.line.title.${fact.from}`);
    case "tags":
      return tp("golive.line.tags", fact.count);
    case "privacy":
      return t(`golive.line.privacy.${fact.value}`);
    case "cover":
      return t("golive.line.cover");
  }
}

/** Where the live goes: a line per platform, each with what it lacks and what changes only there. */
export function DestinationList({
  slim,
  locked,
}: {
  slim: boolean;
  /** A live or a rehearsal already took this list, so changing it now would do nothing. */
  locked: boolean;
}) {
  const t = useT();
  const targets = useStore((s) => s.config!.targets);
  const addTarget = useStore((s) => s.addTarget);
  const report = useStore((s) => s.rehearsal);
  const { pending } = useReadiness();
  const [picking, setPicking] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const add = () => setPicking(true);
  return (
    <section className="shrink-0">
      <div
        className={cn(
          "flex items-center justify-between",
          slim ? "mb-1.5" : "mb-2.5",
        )}
      >
        <h3 className={slim ? "text-lg" : "text-xl"}>
          {t("golive.destinations.title")}
        </h3>
        {targets.length > 0 && (
          <Button variant="ghost" size="sm" disabled={locked} onClick={add}>
            <Plus className="size-4" /> {t("golive.destinations.add")}
          </Button>
        )}
      </div>
      {targets.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-surface p-4">
          <p className="text-sm text-ink-muted">{t("golive.line.empty")}</p>
          <Button variant="primary" onClick={add}>
            <Plus className="size-4" /> {t("golive.line.empty.cta")}
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border-soft rounded-lg bg-surface">
          {targets.map((target) => (
            <DestinationLine
              key={target.id}
              target={target}
              issues={
                pending.find((one) => one.target.id === target.id)?.issues ??
                NO_ISSUES
              }
              report={report}
              slim={slim}
              locked={locked}
              open={opened === target.id}
              onOpen={(open) => setOpened(open ? target.id : null)}
            />
          ))}
        </ul>
      )}
      {picking && (
        <PlatformPicker
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false);
            addTarget(id);
          }}
        />
      )}
    </section>
  );
}

const TEXT: Record<LineTone, string> = {
  ok: "text-ok",
  warn: "font-semibold text-warn",
  bad: "font-semibold text-bad",
  quiet: "text-ink-muted",
};

function DestinationLine({
  target,
  issues,
  report,
  slim,
  locked,
  open,
  onOpen,
}: {
  target: Target;
  issues: readonly TargetIssue[];
  report: RehearsalReport | null;
  slim: boolean;
  locked: boolean;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const targets = useStore((s) => s.config!.targets);
  const settings = useStore((s) => s.config!.settings);
  const logins = useStore((s) => s.chatLogin);
  const toggleTarget = useStore((s) => s.toggleTarget);
  const context = useReadinessContext();
  const { lacks, action, panel } = useConnectLine(target, issues);
  const account = useMemo(
    () =>
      titleAccount(
        target,
        targets,
        ACCOUNT_PLATFORMS.filter((id) => logins[id].state === "connected"),
      ),
    [target, targets, logins],
  );
  const name = target.name || platformName(target.platformId, t);
  const on = target.enabled;
  const tried = on && report ? rehearsalLine(report, target.id, t) : null;
  const line = !on
    ? { tone: "quiet" as const, text: t("golive.line.off") }
    : lacks
      ? { tone: "warn" as const, text: lacks }
      : (tried ?? {
          tone: "quiet" as const,
          text: lineFacts(target, account, settings, context)
            .map((fact) => factText(fact, i18n))
            .join(" · "),
        });
  const shown = open && on && !!account && !lacks;
  return (
    <li>
      <div
        className={cn(
          "flex items-center gap-4 px-4 py-1.5",
          slim ? "min-h-14" : "min-h-[66px]",
        )}
      >
        <span className={cn("transition-opacity", !on && "opacity-35")}>
          <PlatformGlyph id={target.platformId} size={slim ? 32 : 36} />
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate font-display text-[17px] font-bold leading-tight",
              !on && "text-ink-faint",
            )}
          >
            {name}
          </p>
          <p
            role={tried ? "status" : undefined}
            title={line.text}
            className={cn("truncate text-[13px]", TEXT[line.tone])}
          >
            {line.text}
          </p>
        </div>
        {!locked && on && action}
        {!locked && on && account && !lacks && (
          <button
            type="button"
            aria-expanded={shown}
            aria-label={t("golive.line.own.aria", { name })}
            onClick={() => onOpen(!open)}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {t("golive.line.own")}
            <ChevronDown
              className={cn(
                "size-4 transition-transform",
                shown && "rotate-180",
              )}
            />
          </button>
        )}
        <Toggle
          checked={on}
          disabled={locked}
          onChange={() => toggleTarget(target.id)}
          label={t("golive.destinations.toggleAria", { name })}
        />
      </div>
      {on && panel && <div className="pb-4 pl-[68px] pr-4">{panel}</div>}
      {shown && (
        <div className="pb-4 pl-[68px] pr-4 pt-1">
          <OwnInfo platform={account} />
        </div>
      )}
    </li>
  );
}
