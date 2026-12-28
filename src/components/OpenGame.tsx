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
import { NoticeLine } from "./NoticeLine";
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

/** Asks once whether the live follows the game that has just opened, and says where it did. */
export function OpenGameNotice({ className }: { className?: string }) {
  const { t, locale } = useI18n();
  const offer = useOpenGame((s) => s.offer);
  const busy = useOpenGame((s) => s.busy);
  const changed = useOpenGame((s) => s.changed);
  const accept = useAnswer();
  if (changed) {
    const names = changed.platforms.map((id) => {
      const { pt, name } = accountProvider(id)!;
      return locale === "pt-BR" ? pt.on : name;
    });
    return (
      <NoticeLine
        tone="ok"
        icon={Check}
        title={t("golive.game.changed", { game: changed.game })}
        className={className}
      >
        {t("golive.game.where", { platforms: joinNames(names, t) })}
      </NoticeLine>
    );
  }
  if (!offer) return null;
  return (
    <NoticeLine
      tone="brass"
      icon={Gamepad2}
      title={t("golive.game.opened", { game: offer.name })}
      className={className}
      actions={
        <>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={keepCategory}
          >
            {t("golive.game.notNow")}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            onClick={() => void accept()}
          >
            {t("golive.game.change")}
          </Button>
        </>
      }
    >
      {t("golive.game.ask")}
    </NoticeLine>
  );
}
