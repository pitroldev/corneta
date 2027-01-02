import { RefreshCw, ShieldCheck, Smartphone, Wifi } from "lucide-react";
import { useEffect } from "react";
import { usePairTicket } from "../../components/deck/pairing";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { QrModal } from "./QrModal";

export function PairModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { ticket, error, clock, expired, issue } = usePairTicket(true);
  // The confirmation prompt takes over once the phone asks to pair.
  useEffect(() => api.subscribeDeck({ pairRequest: onClose }), [onClose]);
  const renews = expired || error !== null;
  return (
    <QrModal
      title={t("settings.deck.pair.title")}
      lede={t("settings.deck.pair.lede")}
      url={ticket?.url ?? null}
      alt={t("settings.deck.pair.qrAlt")}
      expired={expired}
      steps={[
        { Icon: Wifi, text: t("settings.deck.pair.step1") },
        { Icon: Smartphone, text: t("settings.deck.pair.step2") },
        { Icon: ShieldCheck, text: t("settings.deck.pair.step3") },
      ]}
      error={error}
      note={
        expired
          ? t("settings.deck.pair.expired")
          : t("settings.deck.pair.expires", { time: clock })
      }
      copied={t("settings.deck.pair.copied")}
      actions={
        <Button variant={renews ? "primary" : "subtle"} onClick={issue}>
          <RefreshCw className="size-4" />
          {t("settings.deck.pair.renew")}
        </Button>
      }
      onClose={onClose}
    />
  );
}
