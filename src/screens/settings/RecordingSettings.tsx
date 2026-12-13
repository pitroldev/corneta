import { FolderOpen, FolderSearch, HardDrive, Play, Video } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "../../components/Modal";
import { Button, Card, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { lowestCommonDenominator } from "../../lib/estimates";
import { useI18n, type MessageKey } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { Slider } from "../../components/Slider";
import { X } from "lucide-react";
import { toast } from "../../lib/toast";
import type { RecordDirCheck } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import { RecordGroup, SettingRow } from "./SettingPrimitives";
import { RecordingPreview } from "./RecordingPreview";

export function RecordingSettings() {
  const { t, fmt } = useI18n();
  const config = useStore((s) => s.config!);
  const settings = config.settings;
  const setSettings = useStore((s) => s.setSettings);
  const [keepPreview, setKeepPreview] = useState<number | null>(null);
  const [check, setCheck] = useState<RecordDirCheck | null>(null);
  // Keep rejected folders separate: check describes the active recording directory.
  const [rejected, setRejected] = useState<{
    path: string;
    error?: string;
  } | null>(null);
  const [testing, setTesting] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const dir = settings.recordVideoDir;

  const generation = useRef(0);
  const accepted = useRef<{ path: string; result: RecordDirCheck } | null>(
    null,
  );
  const [checking, setChecking] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const validate = useCallback(
    async (path: string, selecting = false) => {
      const id = ++generation.current;
      setChecking(true);
      setUnavailable(false);
      setRejected(null);
      if (!selecting) setCheck(null);
      try {
        const c = await api.recordCheckDir(path);
        if (generation.current !== id || !mounted.current) return;
        if (selecting && !c.ok) {
          setRejected({ path, error: c.error });
          return;
        }
        setCheck(c);
        if (selecting) {
          accepted.current = { path, result: c };
          setSettings({ recordVideoDir: path });
        }
      } catch (e) {
        if (id === generation.current && mounted.current) {
          setUnavailable(true);
          toast.error(errMsg(e));
        }
      } finally {
        if (id === generation.current && mounted.current) setChecking(false);
      }
    },
    [setSettings],
  );

  useEffect(() => {
    generation.current++;
    const recent = accepted.current;
    accepted.current = null;
    if (!settings.recordVideo) {
      setChecking(false);
      setCheck(null);
    } else if (recent?.path === dir) setCheck(recent.result);
    else void validate(dir);
  }, [dir, settings.recordVideo, validate]);

  const kbps =
    lowestCommonDenominator(config).videoKbps ??
    Math.max(
      2500,
      ...config.targets
        .filter((x) => x.enabled)
        .map((x) => x.encoding.preset?.videoBitrateKbps || 0),
    );
  const gbPerHour = ((kbps + 160) * 3600) / 8 / 1024 / 1024;

  const runTest = async () => {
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

  const pick = async () => {
    const id = generation.current;
    try {
      const chosen = await api.recordPickDir();
      if (chosen && mounted.current && generation.current === id)
        await validate(chosen, chosen !== dir);
    } catch (e) {
      if (mounted.current) toast.error(errMsg(e));
    }
  };

  const dirErrorKey = (error: string | undefined): MessageKey =>
    error === "notDir"
      ? "settings.record.dir.error.notDir"
      : error === "readonly"
        ? "settings.record.dir.error.readonly"
        : "settings.record.dir.error.missing";

  const openDir = async () => {
    try {
      await api.openRecordingFolder();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const freeGb = check?.freeBytes != null ? check.freeBytes / 1024 ** 3 : null;
  const keepGb = keepPreview ?? settings.recordVideoKeepGb;
  // Warn before the recording limit exceeds free space; retention cleanup runs afterward.
  const keepOverFree = freeGb != null && keepGb > freeGb;

  return (
    <Card className="mb-4">
      <h3 className="mb-1 flex items-center gap-2 text-lg">
        <Video className="size-5 text-brass" /> {t("settings.record.title")}
      </h3>
      <p className="mb-3 text-xs text-ink-faint">{t("settings.record.desc")}</p>

      <div className="divide-y divide-border-soft">
        <SettingRow
          title={t("settings.record.video.label")}
          desc={t("settings.record.video.hint", { gb: fmt.dec(gbPerHour, 1) })}
        >
          <Toggle
            checked={settings.recordVideo}
            onChange={(v) => setSettings({ recordVideo: v })}
            label={t("settings.record.video.label")}
          />
        </SettingRow>

        {settings.recordVideo && (
          <div className="flex flex-col gap-3 py-3.5">
            <section className="rounded-md bg-surface-2 p-3">
              <RecordGroup icon={<FolderOpen className="size-4" />}>
                {t("settings.record.dir.label")}
              </RecordGroup>

              <p
                data-selectable
                className="mt-2 rounded bg-surface px-2.5 py-2 font-mono text-xs break-all text-ink-muted"
              >
                {dir || t("settings.record.dir.default")}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => void openDir()}>
                  <FolderOpen className="size-4" />{" "}
                  {t("settings.record.dir.open")}
                </Button>
                <Button size="sm" variant="subtle" onClick={() => void pick()}>
                  <FolderSearch className="size-4" />{" "}
                  {t("settings.record.dir.pick")}
                </Button>
                {dir && (
                  <button
                    onClick={() => setSettings({ recordVideoDir: "" })}
                    className="text-xs font-semibold text-ink-faint hover:text-brass"
                  >
                    {t("settings.record.dir.reset")}
                  </button>
                )}
              </div>

              {checking && <p role="status">{t("settings.record.checking")}</p>}
              {unavailable && (
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => void validate(dir)}
                >
                  {t("settings.record.checkAgain")}
                </Button>
              )}
              {(rejected ||
                (check &&
                  (check.error ||
                    check.removableOrNetwork ||
                    check.longPath))) && (
                <div className="mt-2 flex flex-col gap-1 text-xs">
                  {rejected ? (
                    <>
                      <span className="font-semibold text-bad">
                        {t("settings.record.dir.error.kept", {
                          path: rejected.path,
                        })}
                      </span>
                      <span className="text-bad">
                        {t(dirErrorKey(rejected.error))}
                      </span>
                    </>
                  ) : (
                    check?.error && (
                      <span className="font-semibold text-bad">
                        {t(dirErrorKey(check.error))}
                      </span>
                    )
                  )}
                  {check?.removableOrNetwork && (
                    <span className="text-warn">
                      {t("settings.record.warn.network")}
                    </span>
                  )}
                  {check?.longPath && (
                    <span className="text-warn">
                      {t("settings.record.warn.longPath")}
                    </span>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-md bg-surface-2 p-3">
              <RecordGroup icon={<HardDrive className="size-4" />}>
                {t("settings.record.group.space")}
              </RecordGroup>

              {freeGb != null && (
                <>
                  <div
                    className="mt-2.5 flex h-3.5 overflow-hidden rounded-md border border-border bg-surface-3"
                    role="img"
                    aria-label={t("settings.record.dir.free", {
                      size: fmt.dec(freeGb, 1),
                      hours: fmt.dec(freeGb / Math.max(gbPerHour, 0.1), 1),
                    })}
                  >
                    <div
                      className={cn(
                        "h-full transition-[width] duration-200",
                        keepOverFree ? "bg-bad" : "bg-brass",
                      )}
                      style={{
                        width: `${Math.min(100, (keepGb / Math.max(freeGb, 0.1)) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-block size-2.5 rounded-[2px]",
                            keepOverFree ? "bg-bad" : "bg-brass",
                          )}
                          aria-hidden
                        />
                        <span className="tabular-nums font-semibold text-ink">
                          {t("settings.record.space.limit", {
                            gb: fmt.num(keepGb),
                          })}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block size-2.5 rounded-[2px] border border-border bg-surface-3"
                          aria-hidden
                        />
                        <span className="tabular-nums">
                          {t("settings.record.space.freeLegend", {
                            gb: fmt.dec(freeGb, 1),
                          })}
                        </span>
                      </span>
                    </div>
                    <span
                      className={cn(
                        "tabular-nums font-semibold",
                        check?.lowSpace || keepOverFree
                          ? "text-warn"
                          : "text-ok",
                      )}
                    >
                      {t("settings.record.dir.free", {
                        size: fmt.dec(freeGb, 1),
                        hours: fmt.dec(freeGb / Math.max(gbPerHour, 0.1), 1),
                      })}
                    </span>
                  </div>
                </>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-semibold">
                  {t("settings.record.keep.label")}
                </span>
                <Slider
                  showValue={false}
                  suffix=" GB"
                  min={5}
                  max={500}
                  step={5}
                  value={keepGb}
                  onPreview={setKeepPreview}
                  onChange={(recordVideoKeepGb) =>
                    setSettings({ recordVideoKeepGb })
                  }
                  className="min-w-40 flex-1"
                  aria-label={t("settings.record.keep.label")}
                />
                <span className="font-mono text-xs whitespace-nowrap">
                  {fmt.num(keepGb)} GB
                  <span className="ml-1.5 text-ink-faint">
                    {t("settings.record.keep.hours", {
                      hours: fmt.dec(keepGb / Math.max(gbPerHour, 0.1), 1),
                    })}
                  </span>
                </span>
              </div>
              <p
                className={cn(
                  "mt-1.5 text-[11px]",
                  keepOverFree ? "font-semibold text-warn" : "text-ink-faint",
                )}
              >
                {keepOverFree
                  ? t("settings.record.keep.over")
                  : t("settings.record.keep.hint")}
              </p>
            </section>

            <div>
              <Button
                size="sm"
                variant="subtle"
                loading={testing}
                onClick={() => void runTest()}
              >
                {!testing && <Play className="size-4" />}
                {testing
                  ? t("settings.record.test.busy")
                  : t("settings.record.test.cta")}
              </Button>
              <p className="mt-1 text-[11px] text-ink-faint">
                {t("settings.record.test.hint")}
              </p>
            </div>
          </div>
        )}

        <SettingRow
          title={t("settings.record.chat.label")}
          desc={t("settings.record.chat.hint")}
        >
          <Toggle
            checked={settings.recordChat}
            onChange={(v) => setSettings({ recordChat: v })}
            label={t("settings.record.chat.label")}
          />
        </SettingRow>
      </div>

      <p className="mt-3 rounded bg-surface-2 px-3 py-2 text-[11px] text-ink-muted">
        {t("settings.record.privacy")}
      </p>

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
    </Card>
  );
}
