import { useEffect } from "react";
import { Check, Gamepad2 } from "lucide-react";
import { useI18n } from "../lib/i18n";
import {
  changeCategory,
  keepCategory,
  useOpenGame,
  watchOpenGame,
} from "../lib/openGame";
import { joinNames } from "../lib/readiness";
import { toast } from "../lib/toast";
import { errMsg } from "../lib/utils";
import { accountProvider } from "../platforms";
import { AlertCard } from "./AlertCard";
import { Button } from "./ui";

/** Looks for a new game while mounted. */
export function OpenGameWatch() {
  useEffect(watchOpenGame, []);
  return null;
}

function useAnswer() {
  const { t } = useI18n();
  return async () => {
    try {
      const sent = await changeCategory();
      if (sent && sent.took < sent.asked)
        toast.error(
          t("golive.streamInfo.partial", { ok: sent.took, total: sent.asked }),
        );
    } catch (error) {
      toast.error(errMsg(error));
    }
  };
}

function useWhere() {
  const { t, locale } = useI18n();
  const changed = useOpenGame((s) => s.changed);
  if (!changed) return null;
  const names = changed.platforms.map((id) => {
    const provider = accountProvider(id)!;
    return locale === "pt-BR" ? provider.pt.on : provider.name;
  });
  return {
    title: t("golive.game.changed", { game: changed.game }),
    where: t("golive.game.where", { platforms: joinNames(names, t) }),
  };
}

export function OpenGameCard() {
  const { t } = useI18n();
  const offer = useOpenGame((s) => s.offer);
  const busy = useOpenGame((s) => s.busy);
  const changed = useWhere();
  const accept = useAnswer();
  if (changed)
    return (
      <AlertCard
        tone="ok"
        icon={Check}
        title={changed.title}
        body={changed.where}
      />
    );
  if (!offer) return null;
  return (
    <AlertCard
      tone="brass"
      icon={Gamepad2}
      title={t("golive.game.opened", { game: offer.name })}
      body={t("golive.game.ask")}
    >
      <Button
        variant="primary"
        size="sm"
        loading={busy}
        disabled={busy}
        onClick={() => void accept()}
      >
        {t("golive.game.change")}
      </Button>
      <Button variant="ghost" size="sm" disabled={busy} onClick={keepCategory}>
        {t("golive.game.notNow")}
      </Button>
    </AlertCard>
  );
}

/** The same question in one line, for the screens without the card. */
export function OpenGameNotice() {
  const { t } = useI18n();
  const offer = useOpenGame((s) => s.offer);
  const busy = useOpenGame((s) => s.busy);
  const changed = useWhere();
  const accept = useAnswer();
  if (changed)
    return (
      <div
        role="status"
        className="flex min-h-9 shrink-0 items-center gap-1.5 bg-ok/15 px-3 text-sm font-bold text-ok"
      >
        <Check className="size-4 shrink-0" strokeWidth={2.8} />
        <span className="truncate">
          {changed.title} · {changed.where}
        </span>
      </div>
    );
  if (!offer) return null;
  return (
    <div
      role="status"
      className="flex min-h-9 shrink-0 items-center gap-3 bg-brass/15 px-3 text-sm font-bold text-brass"
    >
      <Gamepad2 className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        {t("golive.game.line", { game: offer.name })}
      </span>
      <button
        type="button"
        disabled={busy}
        onClick={() => void accept()}
        className="min-h-7 shrink-0 rounded-sm bg-brass px-2.5 font-display text-xs font-bold text-brass-ink disabled:opacity-60"
      >
        {t("golive.game.change")}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={keepCategory}
        className="min-h-7 shrink-0 text-xs text-ink-muted hover:text-ink"
      >
        {t("golive.game.notNow")}
      </button>
    </div>
  );
}
