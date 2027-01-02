import { Copy, QrCode, X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Modal } from "../../components/Modal";
import { QrSvg } from "../../components/deck/pairing";
import { Button } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import { cn } from "../../lib/utils";

/** A link for the phone to read, with what to do before and after. */
export function QrModal({
  title,
  lede,
  url,
  alt,
  expired = false,
  steps,
  error,
  note,
  copied,
  actions,
  onClose,
}: {
  title: string;
  lede: string;
  /** Null until it is ready. */
  url: string | null;
  alt: string;
  expired?: boolean;
  steps: readonly { Icon: LucideIcon; text: string }[];
  error: string | null;
  note: string;
  /** Said once the link is in the clipboard. */
  copied: string;
  actions: ReactNode;
  onClose: () => void;
}) {
  const t = useT();
  const copy = () => {
    if (!url) return;
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(url))
      .then(() => toast.info(copied))
      .catch(() => toast.error(t("settings.deck.pair.copyFailed")));
  };
  return (
    <Modal title={title} onClose={onClose} className="max-w-xl">
      <div className="rounded-lg border-2 border-border bg-surface p-6 pop">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brass text-brass-ink pop-sm">
            <QrCode className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl">{title}</h3>
            <p className="text-sm text-ink-muted">{lede}</p>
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
            {url ? (
              <QrSvg text={url} label={alt} />
            ) : (
              <div className="size-full animate-pulse bg-surface-3" />
            )}
          </div>
          <ol className="min-w-0 flex-1 basis-56 space-y-3 text-sm">
            {steps.map(({ Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-brass">
                  <Icon className="size-4" />
                </span>
                <span className="pt-1.5">{text}</span>
              </li>
            ))}
          </ol>
        </div>
        {error ? (
          <p className="mt-5 text-sm font-semibold text-bad">{error}</p>
        ) : (
          <p className="mt-5 text-sm text-ink-muted" aria-live="polite">
            {url ? note : t("settings.deck.pair.loading")}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {actions}
          <Button variant="ghost" onClick={copy} disabled={!url || expired}>
            <Copy className="size-4" />
            {t("settings.deck.pair.copy")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
