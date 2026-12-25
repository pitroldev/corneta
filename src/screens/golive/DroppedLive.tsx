import { useCallback, useEffect, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { AlertCard } from "../../components/AlertCard";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { bold, useI18n } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import type { DroppedLiveInfo } from "../../lib/types";
import { errMsg } from "../../lib/utils";
import { accountProvider } from "../../platforms";

const REFRESH_MS = 60_000;

/** A live that fell while its broadcast is still open on the platform, viewers and all. */
export function DroppedLive({
  starting,
  onStart,
  onShown,
}: {
  starting: boolean;
  onStart: (resume: boolean) => void;
  onShown: (shown: boolean) => void;
}) {
  const { t, tp, fmt, locale } = useI18n();
  const [dropped, setDropped] = useState<DroppedLiveInfo | null>(null);
  const [ending, setEnding] = useState(false);
  const load = useCallback(() => {
    if (!document.hidden)
      api
        .droppedLive()
        .then(setDropped)
        // Going live works without this offer.
        .catch(() => setDropped(null));
  }, []);
  useEffect(() => {
    load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener("focus", load);
    return () => {
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("focus", load);
    };
  }, [load]);
  const shown = dropped !== null;
  useEffect(() => {
    if (!shown) return;
    onShown(true);
    const id = setInterval(load, REFRESH_MS);
    return () => {
      clearInterval(id);
      onShown(false);
    };
  }, [shown, load, onShown]);

  if (!dropped) return null;
  const provider = accountProvider(dropped.platform);
  const platform =
    locale === "pt-BR" ? (provider?.pt.of ?? "") : (provider?.name ?? "");
  const minutes = Math.floor((Date.now() - dropped.droppedAt) / 60_000);
  const ago =
    minutes < 1
      ? t("golive.dropped.justNow")
      : tp("golive.dropped.minutes", minutes);
  const { viewers } = dropped;
  const end = async () => {
    setEnding(true);
    try {
      await api.endDroppedLive();
      setDropped(null);
      toast.success(t("golive.dropped.ended"));
    } catch (error) {
      toast.error(errMsg(error));
      load();
    } finally {
      setEnding(false);
    }
  };
  return (
    <AlertCard
      tone="brass"
      icon={RotateCcw}
      title={t("golive.dropped.title", { platform })}
      body={
        viewers
          ? bold(
              t,
              viewers === 1
                ? "golive.dropped.waiting.one"
                : "golive.dropped.waiting.other",
              { ago, count: fmt.num(viewers) },
            )
          : t("golive.dropped.nobody", { ago })
      }
    >
      <Button
        variant="primary"
        size="sm"
        disabled={starting || ending}
        loading={starting}
        onClick={() => onStart(true)}
      >
        {!starting && <Play className="size-4" />} {t("golive.dropped.back")}
      </Button>
      <Button
        variant="subtle"
        size="sm"
        disabled={starting || ending}
        onClick={() => onStart(false)}
      >
        {t("golive.dropped.another")}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={starting || ending}
        loading={ending}
        onClick={() => void end()}
      >
        {t("golive.dropped.end")}
      </Button>
    </AlertCard>
  );
}
