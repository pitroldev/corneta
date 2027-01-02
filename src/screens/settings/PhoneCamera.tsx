import { Camera, QrCode, RefreshCw, Smartphone, Wifi } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { NoticeLine } from "../../components/NoticeLine";
import { PutInObs, PutInScene } from "../../components/PutInObs";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { CameraStatus } from "../../lib/types";
import { useCameraStatus } from "../../lib/useCameraStatus";
import { useConfirm } from "../../lib/useConfirm";
import { useEncoder } from "../../lib/useEncoder";
import { cn, errMsg } from "../../lib/utils";
import { QrModal } from "./QrModal";
import { SettingNote, SettingRow, SettingToggle } from "./SettingPrimitives";
import { useOnAir } from "./useObsState";

const ObsWizard = lazy(() =>
  import("../../components/ObsWizard").then((m) => ({ default: m.ObsWizard })),
);

/** A page OBS was just given takes a while to say so. */
const ARRIVE_MS = 6000;

export function PhoneCamera() {
  const t = useT();
  const enabled = useStore((s) => s.config!.settings.phoneCameraEnabled);
  const setSettings = useStore((s) => s.setSettings);
  const status = useCameraStatus();
  return (
    <>
      <SettingToggle
        id="camera"
        title={t("settings.camera.toggle")}
        desc={t("settings.camera.toggle.desc")}
        checked={enabled}
        onChange={(phoneCameraEnabled) => setSettings({ phoneCameraEnabled })}
      />
      {enabled && (
        <>
          <Phone status={status} />
          <InObs status={status} />
          <SettingNote>
            {!status?.phone && `${t("settings.deck.firstTime")} `}
            {t("settings.camera.note")}
          </SettingNote>
        </>
      )}
    </>
  );
}

function Phone({ status }: { status: CameraStatus | null }) {
  const t = useT();
  const { name: app } = useEncoder();
  const [reading, setReading] = useState(false);
  const phone = status?.phone;
  const name = phone?.name;
  useEffect(() => {
    // Once a phone reads the code, the line behind the window says what comes next.
    if (name) setReading(false);
  }, [name]);

  const sentence = () => {
    if (status?.error) return status.error;
    if (!status?.running) return t("settings.deck.status.starting");
    if (!phone) return t("settings.camera.nobody");
    return phone.live
      ? t("settings.camera.live", { name: phone.name, app })
      : t("settings.camera.connected", { name: phone.name });
  };
  return (
    <SettingRow
      id="camera.phone"
      title={t("settings.camera.phone")}
      desc={
        <span
          role="status"
          className={cn(
            "break-words",
            status?.error ? "font-semibold text-bad" : phone && "text-ok",
          )}
        >
          {sentence()}
        </span>
      }
    >
      <Button
        size="sm"
        variant={phone ? "subtle" : "primary"}
        disabled={!status?.running}
        onClick={() => setReading(true)}
      >
        <QrCode className="size-4" aria-hidden />
        {t("settings.deck.pair.cta")}
      </Button>
      {reading && <ReadCode onClose={() => setReading(false)} />}
    </SettingRow>
  );
}

function ReadCode({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(true);
  const renew = useConfirm(4000, { minDelayMs: 300 });
  const here = useRef(true);

  const show = async (prepare?: () => Promise<void>) => {
    setMaking(true);
    setError(null);
    try {
      await prepare?.();
      const next = await api.cameraLink();
      if (here.current) setLink(next);
    } catch (e) {
      if (here.current) setError(errMsg(e));
    } finally {
      if (here.current) setMaking(false);
    }
  };
  useEffect(() => {
    here.current = true;
    void show();
    return () => {
      here.current = false;
    };
  }, []);

  return (
    <QrModal
      title={t("settings.camera.name")}
      lede={t("settings.deck.pair.lede")}
      url={making ? null : link}
      alt={t("settings.camera.qr.alt")}
      steps={[
        { Icon: Wifi, text: t("settings.deck.pair.step1") },
        { Icon: Smartphone, text: t("settings.deck.pair.step2") },
        { Icon: Camera, text: t("settings.camera.qr.step3") },
      ]}
      error={error}
      note={t("settings.camera.qr.note")}
      copied={t("settings.camera.qr.copied")}
      actions={
        <Button
          variant={renew.armed ? "danger" : "subtle"}
          disabled={making}
          onClick={() => {
            if (error && !link) void show();
            else if (renew.confirm()) void show(() => api.cameraReplaceLink());
          }}
        >
          <RefreshCw className="size-4" aria-hidden />
          {renew.armed
            ? t("settings.camera.qr.renewConfirm")
            : error && !link
              ? t("golive.error.retry")
              : t("settings.deck.pair.renew")}
        </Button>
      }
      onClose={onClose}
    />
  );
}

/** Puts the camera in the scene that is open in OBS, even if another scene has it. */
function usePut(status: CameraStatus | null) {
  const t = useT();
  const { name: app } = useEncoder();
  const [putting, setPutting] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) return;
    const done = setTimeout(() => setSent(false), ARRIVE_MS);
    return () => clearTimeout(done);
  }, [sent]);
  const there = sent || Boolean(status?.inObs || status?.asleep);
  const put = async () => {
    setPutting(true);
    try {
      await api.cameraObsAddSource();
      setSent(true);
      const name = t("settings.camera.name");
      toast.success(
        there
          ? t("overlays.obs.scene.added", { name })
          : t("overlays.obs.added", { name, app }),
      );
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setPutting(false);
    }
  };
  return { there, putting, onPut: () => void put() };
}

function InObs({ status }: { status: CameraStatus | null }) {
  const t = useT();
  const { app } = useEncoder();
  const onAir = useOnAir();
  const [setup, setSetup] = useState(false);
  const put = usePut(status);
  useEffect(() => {
    // The watch of this screen rests during a live, and by then nobody may have asked OBS yet.
    void useStore.getState().runObsCheck();
  }, []);
  return (
    <SettingRow
      id="camera.obs"
      title={t("settings.camera.obs")}
      desc={
        app === "obs" &&
        t(put.there ? "settings.camera.obs.there" : "settings.camera.obs.desc")
      }
      below={
        status?.asleep ? (
          <NoticeLine
            tone="warn"
            icon={RefreshCw}
            title={t(onAir ? "overlays.asleep.live" : "overlays.asleep")}
            className="mt-2"
          >
            {t("settings.camera.asleep")}
          </NoticeLine>
        ) : (
          <div className="-ml-3">
            <PutInScene {...put} />
          </div>
        )
      }
    >
      <PutInObs
        {...put}
        size="sm"
        address={status?.running ? status.url : null}
        onSetup={() => setSetup(true)}
      />
      {setup && (
        <Suspense>
          <ObsWizard
            onClose={() => {
              setSetup(false);
              void useStore.getState().runObsCheck(true);
            }}
          />
        </Suspense>
      )}
    </SettingRow>
  );
}
