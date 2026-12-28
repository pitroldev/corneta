import { Lock } from "lucide-react";
import { CopyField, Hint, Input } from "../../../components/ui";
import { obsIngestUrl } from "../../../lib/factory";
import { useT } from "../../../lib/i18n";
import { isPort, typedPort } from "../../../lib/localPort";
import { useStore } from "../../../lib/store";
import { draftInputProps, useDraft } from "../../../lib/useDraft";
import { useEncoder } from "../../../lib/useEncoder";
import { sanitizeHost } from "../../../lib/validation";
import { ObsConnection } from "../ObsConnection";
import {
  Field,
  SettingFold,
  SettingRow,
  SettingToggle,
} from "../SettingPrimitives";
import { useObsState, useOnAir } from "../useObsState";

export function ObsTopic({ unfolded }: { unfolded: boolean }) {
  const t = useT();
  const autoStartObs = useStore((s) => s.config!.settings.autoStartObs);
  const setSettings = useStore((s) => s.setSettings);
  const { byHand } = useEncoder();
  return (
    <>
      <ObsConnection />
      {byHand && <PasteAddress />}
      <SettingToggle
        id="obs.autostart"
        title={t("settings.obs.autostart.title")}
        desc={t("settings.obs.autostart.desc")}
        checked={autoStartObs}
        onChange={(on) => setSettings({ autoStartObs: on })}
      />
      <ObsPassword />
      <SettingFold
        title={t("settings.obs.advanced.title")}
        desc={t("settings.obs.advanced.sub")}
        startOpen={unfolded}
      >
        {!byHand && <PasteAddress />}
        <LocalAddress />
      </SettingFold>
    </>
  );
}

function ObsPassword() {
  const t = useT();
  const setSettings = useStore((s) => s.setSettings);
  const draft = useDraft(
    useStore((s) => s.config!.settings.obsPassword),
    (obsPassword) => setSettings({ obsPassword }),
  );
  const asksForIt = useObsState() === "password";
  const where = t("settings.obs.password.where");
  return (
    <SettingRow
      id="obs.password"
      title={t("settings.obs.password.title")}
      desc={
        asksForIt ? (
          where
        ) : (
          <>
            {t("settings.obs.password.desc")} <Hint text={where} />
          </>
        )
      }
    >
      <div className="w-44 shrink-0">
        <Input
          type="password"
          aria-label={t("settings.obs.password.title")}
          placeholder={t("settings.obs.password.placeholder")}
          {...draftInputProps(draft)}
        />
      </div>
    </SettingRow>
  );
}

function PasteAddress() {
  const t = useT();
  const ingest = useStore((s) => s.config!.ingest);
  return (
    <SettingRow
      id="obs.address"
      title={t("settings.obs.address.title")}
      desc={t("settings.obs.address.desc")}
      below={
        <div className="mt-3 grid gap-3">
          <CopyField
            stacked
            label={t("settings.obs.paste.field.server")}
            value={obsIngestUrl(ingest)}
          />
          <CopyField
            stacked
            label={t("settings.obs.paste.field.key")}
            value={ingest.key}
            mono
          />
        </div>
      }
    />
  );
}

/** Where Corneta waits for the picture; it cannot move under a live. */
function LocalAddress() {
  const t = useT();
  const ingest = useStore((s) => s.config!.ingest);
  const setIngest = useStore((s) => s.setIngest);
  const onAir = useOnAir();
  const host = useDraft(
    ingest.host,
    (next) => setIngest({ host: next }),
    sanitizeHost,
  );
  const port = useDraft(
    String(ingest.port),
    (next) => setIngest({ port: Number(next) }),
    (next) => String(typedPort(next, ingest.port)),
  );
  const app = useDraft(ingest.app, (next) => setIngest({ app: next }));
  const key = useDraft(ingest.key, (next) => setIngest({ key: next }));
  const invalidPort = !isPort(port.value);
  return (
    <SettingRow
      id="obs.local"
      title={t("settings.obs.local.title")}
      desc={
        onAir ? (
          <span className="flex items-start gap-1.5 font-semibold text-warn">
            <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {t("settings.obs.ingest.liveLock")}
          </span>
        ) : (
          t("settings.obs.advanced.desc")
        )
      }
      below={
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label={t("settings.obs.advanced.field.host")}>
            <Input {...draftInputProps(host)} disabled={onAir} />
          </Field>
          <Field label={t("settings.obs.advanced.field.port")}>
            <Input
              {...draftInputProps(port)}
              inputMode="numeric"
              disabled={onAir}
              invalid={invalidPort}
            />
            {invalidPort && (
              <span className="font-medium text-bad">
                {t("settings.obs.advanced.port.invalid")}
              </span>
            )}
          </Field>
          <Field label={t("settings.obs.advanced.field.app")}>
            <Input {...draftInputProps(app)} disabled={onAir} />
          </Field>
          <Field label={t("settings.obs.advanced.field.localKey")}>
            <Input {...draftInputProps(key)} disabled={onAir} />
          </Field>
        </div>
      }
    />
  );
}
