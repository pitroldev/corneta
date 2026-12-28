import {
  Copy,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wifi,
  X,
} from "lucide-react";
import { useEffect } from "react";
import { Modal } from "../../components/Modal";
import { QrSvg, usePairTicket } from "../../components/deck/pairing";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import { cn } from "../../lib/utils";

const PAIR_STEPS = [
  { Icon: Wifi, key: "settings.deck.pair.step1" },
  { Icon: Smartphone, key: "settings.deck.pair.step2" },
  { Icon: ShieldCheck, key: "settings.deck.pair.step3" },
] as const;

export function PairModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { ticket, error, clock, expired, issue } = usePairTicket(true);
  // The confirmation prompt takes over once the phone asks to pair.
  useEffect(() => api.subscribeDeck({ pairRequest: onClose }), [onClose]);

  const copy = () => {
    if (!ticket) return;
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(ticket.url))
      .then(() => toast.info(t("settings.deck.pair.copied")))
      .catch(() => toast.error(t("settings.deck.pair.copyFailed")));
  };

  return (
    <Modal
      title={t("settings.deck.pair.title")}
      onClose={onClose}
      className="max-w-xl"
    >
      <div className="rounded-lg border-2 border-border bg-surface p-6 pop">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brass text-brass-ink pop-sm">
            <QrCode className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl">{t("settings.deck.pair.title")}</h3>
            <p className="text-sm text-ink-muted">
              {t("settings.deck.pair.lede")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-m-1 grid size-9 place-items-center rounded-md text-ink-faint hover:bg-surface-2 hover:text-ink"
            aria-label={t("settings.deck.pair.close")}
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <div
            className={cn(
              "relative size-52 shrink-0 overflow-hidden rounded-md bg-white p-2 pop",
              expired && "opacity-25",
            )}
          >
            {ticket ? (
              <QrSvg text={ticket.url} label={t("settings.deck.pair.qrAlt")} />
            ) : (
              <div className="size-full animate-pulse bg-surface-3" />
            )}
          </div>
          <ol className="min-w-0 flex-1 basis-56 space-y-3 text-sm">
            {PAIR_STEPS.map(({ Icon, key }) => (
              <li key={key} className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-brass">
                  <Icon className="size-4" />
                </span>
                <span className="pt-1.5">{t(key)}</span>
              </li>
            ))}
          </ol>
        </div>
        {error ? (
          <p className="mt-5 text-sm font-semibold text-bad">{error}</p>
        ) : (
          <p className="mt-5 text-sm text-ink-muted" aria-live="polite">
            {expired
              ? t("settings.deck.pair.expired")
              : ticket
                ? t("settings.deck.pair.expires", { time: clock })
                : t("settings.deck.pair.loading")}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant={expired || error ? "primary" : "subtle"}
            onClick={issue}
            data-on-brass={expired || error ? true : undefined}
          >
            <RefreshCw className="size-4" />
            {t("settings.deck.pair.renew")}
          </Button>
          <Button variant="ghost" onClick={copy} disabled={!ticket || expired}>
            <Copy className="size-4" />
            {t("settings.deck.pair.copy")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
