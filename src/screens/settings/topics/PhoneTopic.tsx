import { QrCode } from "lucide-react";
import { useCallback, useState } from "react";
import { useDeckStatus } from "../../../components/deck/pairing";
import { Button } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useI18n } from "../../../lib/i18n";
import { useStore } from "../../../lib/store";
import { toast } from "../../../lib/toast";
import type { DeckStatus } from "../../../lib/types";
import { useConfirm } from "../../../lib/useConfirm";
import { cn, errMsg } from "../../../lib/utils";
import { PairModal } from "../PairModal";
import { PhoneCamera } from "../PhoneCamera";
import { SettingNote, SettingRow, SettingToggle } from "../SettingPrimitives";

export function PhoneTopic() {
  const { t } = useI18n();
  const enabled = useStore((s) => s.config!.settings.deckEnabled);
  const setSettings = useStore((s) => s.setSettings);
  return (
    <>
      <SettingToggle
        id="deck"
        title={t("settings.deck.toggle")}
        desc={t("settings.deck.toggle.desc")}
        checked={enabled}
        onChange={(deckEnabled) => setSettings({ deckEnabled })}
      />
      {enabled ? (
        <Phones />
      ) : (
        <SettingNote className="pb-3">{t("settings.deck.desc")}</SettingNote>
      )}
      <PhoneCamera />
    </>
  );
}

function Phones() {
  const { t } = useI18n();
  const status = useDeckStatus();
  const [pairing, setPairing] = useState(false);
  const closePairing = useCallback(() => setPairing(false), []);
  const ready = status?.running && status.address;
  const phones = status?.devices ?? [];
  return (
    <>
      <SettingRow
        id="deck.pair"
        title={t("settings.deck.pair.title")}
        desc={
          <span
            aria-live="polite"
            className={cn(
              "break-words",
              status?.error
                ? "font-semibold text-bad"
                : status?.running && !ready && "font-semibold text-warn",
            )}
          >
            {status?.error
              ? status.error
              : status?.running
                ? status.address
                  ? t("settings.deck.status.on", { address: status.address })
                  : t("settings.deck.status.noNetwork")
                : t("settings.deck.status.starting")}
          </span>
        }
      >
        <Button
          size="sm"
          variant="primary"
          disabled={!ready}
          onClick={() => setPairing(true)}
        >
          <QrCode className="size-4" aria-hidden />
          {t("settings.deck.pair.cta")}
        </Button>
      </SettingRow>
      <SettingRow
        id="deck.devices"
        title={t("settings.deck.devices")}
        desc={!phones.length && t("settings.deck.devices.empty")}
        below={
          phones.length > 0 && (
            <ul>
              {phones.map((phone) => (
                <Phone key={phone.id} phone={phone} />
              ))}
            </ul>
          )
        }
      />
      <SettingNote className="pb-3">
        {!phones.length && `${t("settings.deck.firstTime")} `}
        {t("settings.deck.note")}
      </SettingNote>
      {pairing && <PairModal onClose={closePairing} />}
    </>
  );
}

function Phone({ phone }: { phone: DeckStatus["devices"][number] }) {
  const { t, fmt } = useI18n();
  const step = useConfirm(3000, { minDelayMs: 300 });
  const remove = () => {
    if (!step.confirm()) return;
    api.deckDeviceRemove(phone.id).then(
      () =>
        toast.success(t("settings.deck.device.removed", { name: phone.name })),
      (e: unknown) => toast.error(errMsg(e)),
    );
  };
  return (
    <li className="flex min-h-12 items-center gap-4 py-1.5">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold">
          {phone.name}
        </span>
        <span
          className={cn(
            "block text-[13px]",
            phone.connected ? "text-ok" : "text-ink-muted",
          )}
        >
          {phone.connected
            ? t("settings.deck.device.connected")
            : t("settings.deck.device.paired", {
                date: fmt.date(phone.pairedAt),
              })}
        </span>
      </span>
      <Button
        size="sm"
        variant={step.armed ? "danger" : "ghost"}
        onClick={remove}
      >
        {step.armed
          ? t("settings.deck.device.removeConfirm")
          : t("settings.deck.device.remove")}
      </Button>
    </li>
  );
}
