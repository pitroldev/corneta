import { FolderOpen, FolderSearch, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Modal } from "../../../components/Modal";
import { Button, Hint, IconButton } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useI18n, type MessageKey } from "../../../lib/i18n";
import { hoursThatFit, recordingGbPerHour } from "../../../lib/recordingSpace";
import { useStore } from "../../../lib/store";
import { toast } from "../../../lib/toast";
import { useSource } from "../../../lib/useSource";
import { errMsg } from "../../../lib/utils";
import { KeepStepper } from "../KeepStepper";
import { RecordingPreview } from "../RecordingPreview";
import { SettingNote, SettingRow, SettingToggle } from "../SettingPrimitives";
import { useOnAir } from "../useObsState";
import { useRecordingFolder } from "../useRecordingFolder";

export function RecordingTopic() {
  const { t, fmt } = useI18n();
  const config = useStore((s) => s.config!);
  const setSettings = useStore((s) => s.setSettings);
  const { sourceKbps } = useSource();
  const { recordVideo, recordChat } = config.settings;
  const gbPerHour = recordingGbPerHour(config, sourceKbps);
  const onAir = useOnAir();
  return (
    <>
      {onAir && (
        <p className="pb-3 text-[13px] text-ink-muted">
          {t("core.onAir.next")}
        </p>
      )}
      <SettingToggle
        id="record"
        title={t("settings.record.video.label")}
        desc={t("settings.record.video.hint", { gb: fmt.dec(gbPerHour, 1) })}
        checked={recordVideo}
        onChange={(on) => setSettings({ recordVideo: on })}
      />
      <SettingToggle
        id="record.chat"
        title={t("settings.record.chat.label")}
        desc={t("settings.record.chat.hint")}
        checked={recordChat}
        onChange={(on) => setSettings({ recordChat: on })}
      />
      {recordVideo && <VideoFiles gbPerHour={gbPerHour} />}
      <SettingNote>{t("settings.record.privacy")}</SettingNote>
    </>
  );
}

const DIR_ERRORS: Record<string, MessageKey> = {
  notDir: "settings.record.dir.error.notDir",
  readonly: "settings.record.dir.error.readonly",
};
const dirError = (error: string | undefined): MessageKey =>
  DIR_ERRORS[error ?? ""] ?? "settings.record.dir.error.missing";

/** Where the recordings go, how many stay and whether this PC can make one. */
function VideoFiles({ gbPerHour }: { gbPerHour: number }) {
  const { t, tp, fmt } = useI18n();
  const keepGb = useStore((s) => s.config!.settings.recordVideoKeepGb);
  const setSettings = useStore((s) => s.setSettings);
  const folder = useRecordingFolder();
  const { dir, check, rejected } = folder;
  const freeGb = check?.freeBytes != null ? check.freeBytes / 1024 ** 3 : null;

  const fits = (gb: number) => {
    const hours = hoursThatFit(gb, gbPerHour);
    return hours
      ? tp("settings.record.keep.fits", hours)
      : t("settings.record.keep.fits.none");
  };

  const openDir = async () => {
    try {
      await api.openRecordingFolder();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const problem = rejected
    ? dirError(rejected.error)
    : check?.error && dirError(check.error);

  return (
    <>
      <SettingRow
        id="record.keep"
        title={t("settings.record.keep.label")}
        desc={
          <>
            {fits(keepGb)} {t("settings.record.keep.hint")}{" "}
            <Hint text={t("settings.record.keep.about")} />
          </>
        }
        below={
          // The limit only does its work while the disk has room for it.
          freeGb !== null &&
          keepGb > freeGb && (
            <p className="mt-1.5 text-[13px] leading-snug font-semibold text-warn">
              {t("settings.record.keep.over")}
            </p>
          )
        }
      >
        <KeepStepper
          gb={keepGb}
          onChange={(recordVideoKeepGb) => setSettings({ recordVideoKeepGb })}
        />
      </SettingRow>
      <SettingRow
        id="record.dir"
        title={t("settings.record.dir.label")}
        desc={
          <>
            {!dir && <div>{t("settings.record.dir.default")}</div>}
            {folder.checking ? (
              <div role="status">{t("settings.record.checking")}</div>
            ) : (
              freeGb !== null &&
              !check?.lowSpace && (
                <div>
                  {t("settings.record.dir.free", { size: fmt.dec(freeGb, 1) })}{" "}
                  {fits(freeGb)}
                </div>
              )
            )}
          </>
        }
        below={
          <div className="mt-2 flex flex-col items-start gap-1.5 text-[13px] leading-snug font-semibold text-warn empty:hidden">
            {dir && (
              <p
                data-selectable
                className="w-full rounded-sm bg-surface-2 px-3 py-2 font-mono text-xs font-normal break-all text-ink-muted"
              >
                {dir}
              </p>
            )}
            {problem && (
              <p role="alert" className="break-words text-bad">
                {rejected && (
                  <span className="block">
                    {t("settings.record.dir.error.kept", {
                      path: rejected.path,
                    })}
                  </span>
                )}
                {t(problem)}
              </p>
            )}
            {check?.lowSpace && freeGb !== null && (
              <p>
                {t("settings.record.dir.low", { size: fmt.dec(freeGb, 1) })}
              </p>
            )}
            {check?.removableOrNetwork && (
              <p>{t("settings.record.warn.network")}</p>
            )}
            {check?.longPath && <p>{t("settings.record.warn.longPath")}</p>}
            {folder.unavailable && (
              <>
                <p>{t("settings.record.dir.unknown")}</p>
                <Button size="sm" onClick={folder.checkAgain}>
                  {t("settings.record.checkAgain")}
                </Button>
              </>
            )}
            {dir && (
              <Button
                size="sm"
                variant="ghost"
                className="-ml-3"
                onClick={folder.useDefault}
              >
                {t("settings.record.dir.reset")}
              </Button>
            )}
          </div>
        }
      >
        <div className="flex shrink-0 items-center gap-1">
          <IconButton
            label={t("settings.record.dir.open")}
            onClick={() => void openDir()}
          >
            <FolderOpen className="size-[18px]" aria-hidden />
          </IconButton>
          <Button size="sm" onClick={() => void folder.pick()}>
            <FolderSearch className="size-4" aria-hidden />
            {t("settings.record.dir.pick")}
          </Button>
        </div>
      </SettingRow>
      <RecordingTest dir={dir} />
    </>
  );
}

function RecordingTest({ dir }: { dir: string }) {
  const { t } = useI18n();
  const [testing, setTesting] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = async () => {
    setTesting(true);
    try {
      const file = await api.recordTest(dir);
      if (!mounted.current) return;
      setPreview(file);
      toast.success(t("settings.record.test.ok"));
    } catch (e) {
      if (mounted.current)
        toast.error(t("settings.record.test.fail", { error: errMsg(e) }));
    } finally {
      if (mounted.current) setTesting(false);
    }
  };

  return (
    <SettingRow
      id="record.test"
      title={t("settings.record.test.label")}
      desc={t("settings.record.test.hint")}
    >
      <Button size="sm" loading={testing} onClick={() => void run()}>
        {!testing && <Play className="size-4" aria-hidden />}
        {testing
          ? t("settings.record.test.busy")
          : t("settings.record.test.cta")}
      </Button>
      {preview && (
        <Modal
          title={t("settings.record.test.modal")}
          className="max-w-xl rounded-xl bg-surface p-5 pop"
          onClose={() => setPreview(null)}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-xl">{t("settings.record.test.modal")}</h2>
            <button
              type="button"
              aria-label={t("components.dialog.close")}
              className="grid size-8 place-items-center"
              onClick={() => setPreview(null)}
            >
              <X className="size-5" />
            </button>
          </div>
          <RecordingPreview path={preview} />
          <p className="mt-2 text-xs text-ink-muted">
            {t("settings.record.test.modal.body")}
          </p>
        </Modal>
      )}
    </SettingRow>
  );
}
