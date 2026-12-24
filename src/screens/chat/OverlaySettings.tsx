import { Bell, Check, Copy, MonitorPlay, RefreshCw, Tv2 } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Select } from "../../components/Select";
import { Slider } from "../../components/Slider";
import { Button, Toggle } from "../../components/ui";
import { api, IS_TAURI, type OverlayInfo } from "../../lib/api";
import { useStore } from "../../lib/store";
import { useChatStore } from "../../lib/store/chat";
import { shownOnStream } from "../../lib/streamChats";
import { Modal } from "../../components/Modal";
import { bold, useT } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import type { AppSettings } from "../../lib/types";
import { errMsg } from "../../lib/utils";
import {
  chatPosOpts,
  counterPosOpts,
  highlightDurOpts,
  highlightPosOpts,
  highlightThemeOpts,
  overlayPosOpts,
  scaleOpts,
} from "./constants";
import { CounterPreview, Counters } from "./Counters";
import { OptRow, PreviewFrame } from "./primitives";
import { StreamChats } from "./StreamChats";

function OverlayBlock({
  title,
  url,
  sourceName,
  onTest,
  testMsg,
  children,
}: {
  title: string;
  url: string;
  sourceName?: string;
  /** Sends an example to OBS; the counter already shows its real number there. */
  onTest?: () => Promise<void>;
  testMsg?: string;
  children?: ReactNode;
}) {
  const t = useT();
  const [installed, setInstalled] = useState(url);
  const live = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* Clipboard access may be denied; manual copying remains available. */
    }
  };
  const addToObs = () =>
    api
      .overlayObsAddSource(url, sourceName)
      .then(() => setInstalled(url))
      .then(() =>
        toast.success(
          t("chat.overlay.added.toast", { block: title.toLowerCase() }),
        ),
      )
      .catch((e) => toast.error(errMsg(e)));
  const test = () =>
    onTest?.()
      .then(() => testMsg && toast.success(testMsg))
      .catch((e) => toast.error(errMsg(e)));
  return (
    <div className="rounded-md bg-surface-2/60 p-2.5 ring-1 ring-border">
      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-brass">
        {title}
      </div>
      <details className="mb-2">
        <summary className="cursor-pointer py-2 text-sm font-semibold">
          {t("overlay.install")}
        </summary>
        <div className="flex items-center gap-1.5">
          <code
            data-selectable
            className="min-w-0 flex-1 truncate rounded-md bg-surface px-2.5 py-2 text-[11px] text-ink-muted ring-1 ring-border"
          >
            {url}
          </code>
          <Button variant="subtle" size="sm" onClick={() => void copy()}>
            {copied ? (
              <Check className="size-3.5" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {copied ? t("chat.common.copied") : t("chat.common.copy")}
          </Button>
        </div>
      </details>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="subtle" size="sm" onClick={() => void addToObs()}>
          <Tv2 className="size-3.5" />{" "}
          {t(installed === url ? "chat.overlay.addToObs" : "overlay.update")}
        </Button>
        {onTest && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (live ? setConfirm(true) : void test())}
          >
            <Bell className="size-3.5" /> {t("overlay.test")}
          </Button>
        )}
      </div>
      {confirm && (
        <Modal
          title={t("overlay.test")}
          onClose={() => setConfirm(false)}
          className="max-w-sm rounded-lg border border-border bg-surface p-4"
        >
          <strong>{title}</strong>
          <p className="my-2 text-sm text-warn">{t("overlay.warn")}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => setConfirm(false)}>
              {t("overlay.back")}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirm(false);
                void test();
              }}
            >
              {t("overlay.confirm")}
            </Button>
          </div>
        </Modal>
      )}
      {children && (
        <div className="mt-2 flex flex-col gap-2 rounded-md bg-surface px-3 py-2">
          {children}
        </div>
      )}
      {installed !== url && (
        <p className="mt-1.5 text-[11px] text-ink-faint">
          {bold(t, "chat.overlay.reAddNote")}
        </p>
      )}
    </div>
  );
}

type Source = "alerts" | "chat" | "highlight" | "counter";
function LocalPreview({
  source,
  settings: s,
}: {
  source: Exclude<Source, "counter">;
  settings: AppSettings;
}) {
  const t = useT();
  const [sample] = useState(() => {
    const state = useChatStore.getState();
    const chat = state.chatMessages.filter((m) => !m.deleted && !m.system);
    const alert = state.alerts[state.alerts.length - 1];
    return { chat, alert };
  });
  const pos =
    source === "alerts"
      ? s.overlayPosition || "top"
      : source === "chat"
        ? s.overlayChatPosition || "bottom"
        : s.overlayHighlightPosition || "bottom";
  const light = source === "highlight" && s.overlayHighlightTheme === "light";
  const scale =
    s.overlayScale === "sm" ? 0.8 : s.overlayScale === "lg" ? 1.25 : 1;
  const rows =
    source === "alerts"
      ? [sample.alert?.user ?? t("chat.overlay.block.alerts")]
      : sample.chat
          .filter((m) => source !== "chat" || shownOnStream(s, m))
          .slice(source === "chat" ? -Math.min(3, s.overlayChatMax || 12) : -1)
          .map((m) => m.author + " · " + m.text);
  return (
    <PreviewFrame position={pos} left={source === "chat"}>
      <div
        className="max-w-[80%] space-y-0.5 overflow-hidden rounded p-1.5"
        style={{
          background: light ? "#fff" : "#21180e",
          color: light ? "#21180e" : "#fff",
          fontSize:
            source === "chat"
              ? Math.max(9, (s.overlayChatSize || 22) * 0.55)
              : 13 * scale,
        }}
      >
        {rows.length
          ? rows.map((row, i) => (
              <div key={i} className="truncate">
                {row}
              </div>
            ))
          : t(`chat.overlay.block.${source}`)}
      </div>
    </PreviewFrame>
  );
}
export function OverlayCard({
  settings,
  setSettings,
}: {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
}) {
  const t = useT();
  const [source, select] = useState<Source>("alerts");
  const enabled = settings.overlayEnabled ?? false;
  const [info, setInfo] = useState<OverlayInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

  const fetchInfo = useCallback(async () => {
    if (!IS_TAURI) return;
    setFetching(true);
    try {
      const i = await api.overlayStatus();
      setInfo(i);
      setFetchFailed(!i);
    } catch {
      setFetchFailed(true);
    } finally {
      setFetching(false);
    }
  }, []);
  // Retry on enable and focus because the local server may still be starting.
  useEffect(() => {
    if (!IS_TAURI || !enabled) return;
    void fetchInfo();
    const onFocus = () => void fetchInfo();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [enabled, fetchInfo]);

  const alertUrl = info
    ? `${info.url}?sound=${(settings.overlaySound ?? true) ? 1 : 0}` +
      `&pos=${settings.overlayPosition || "top"}` +
      `&dur=${settings.overlayDurationSecs ?? 6}` +
      `&scale=${settings.overlayScale || "md"}` +
      `&follows=${(settings.overlayShowFollows ?? true) ? 1 : 0}`
    : "";
  const chatUrl = info
    ? `${info.chatUrl}?pos=${settings.overlayChatPosition || "bottom"}` +
      `&size=${settings.overlayChatSize ?? 22}` +
      `&max=${settings.overlayChatMax ?? 12}` +
      `&badges=${(settings.overlayChatBadges ?? true) ? 1 : 0}` +
      `&platform=${(settings.overlayChatPlatform ?? true) ? 1 : 0}` +
      `&nocmd=${(settings.overlayChatHideCommands ?? false) ? 1 : 0}` +
      `&fade=${settings.overlayChatFadeSecs ?? 0}`
    : "";
  const highlightUrl = info
    ? `${info.highlightUrl}?pos=${settings.overlayHighlightPosition || "bottom"}` +
      `&dur=${settings.overlayHighlightDurationSecs ?? 0}` +
      `&theme=${settings.overlayHighlightTheme || "dark"}` +
      `&scale=${settings.overlayScale || "md"}`
    : "";

  const toggle = async (on: boolean) => {
    setSettings({ overlayEnabled: on });
    if (!IS_TAURI) return;
    setBusy(true);
    try {
      if (on) {
        setInfo(await api.overlayStart());
        setFetchFailed(false);
      } else {
        await api.overlayStop();
        setInfo(null);
      }
    } catch (e) {
      toast.error(errMsg(e));
      setSettings({ overlayEnabled: !on });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MonitorPlay className="size-4 text-brass" />
          <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">
            {t("chat.overlay.section")}
          </span>
        </div>
        <Toggle
          checked={enabled}
          onChange={(v) => void toggle(v)}
          disabled={busy}
          label={t("chat.overlay.section")}
        />
      </div>
      <p className="mb-2 text-[11px] text-ink-faint">
        {bold(t, "chat.overlay.lede")}
      </p>

      {enabled &&
        (!IS_TAURI ? (
          <p className="text-xs text-ink-muted">
            {t("chat.account.desktopOnly")}
          </p>
        ) : !info ? (
          <div className="flex flex-col items-center gap-2 rounded-md border-2 border-dashed border-border bg-surface-2 px-3 py-3 text-center text-xs text-ink-muted">
            {busy || fetching || !fetchFailed ? (
              t("chat.overlay.starting")
            ) : (
              <>
                {t("chat.overlay.fetchError")}
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => void fetchInfo()}
                >
                  <RefreshCw className="size-3.5" /> {t("golive.error.retry")}
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1">
              {(["alerts", "chat", "highlight", "counter"] as const).map(
                (key) => (
                  <Button
                    key={key}
                    size="sm"
                    aria-pressed={source === key}
                    variant={source === key ? "primary" : "subtle"}
                    onClick={() => select(key)}
                  >
                    {t(`chat.overlay.block.${key}`)}
                  </Button>
                ),
              )}
            </div>
            {source === "counter" ? (
              <CounterPreview settings={settings} />
            ) : (
              <LocalPreview key={source} settings={settings} source={source} />
            )}
            <div hidden={source !== "alerts"}>
              <OverlayBlock
                title={t("chat.overlay.block.alerts")}
                url={alertUrl}
                onTest={() => api.overlayTest()}
                testMsg={t("chat.overlay.test.alerts")}
              >
                <OptRow label={t("chat.overlay.opt.position")}>
                  <Select
                    className="w-40"
                    value={settings.overlayPosition || "top"}
                    options={overlayPosOpts(t)}
                    onChange={(v) => setSettings({ overlayPosition: v })}
                    aria-label={t("chat.overlay.aria.alertPosition")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.size")}>
                  <Select
                    className="w-40"
                    value={settings.overlayScale || "md"}
                    options={scaleOpts(t)}
                    onChange={(v) => setSettings({ overlayScale: v })}
                    aria-label={t("chat.overlay.aria.alertSize")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.duration")}>
                  <Slider
                    className="w-40"
                    value={settings.overlayDurationSecs ?? 6}
                    min={3}
                    max={15}
                    suffix="s"
                    onChange={(v) => setSettings({ overlayDurationSecs: v })}
                    aria-label={t("chat.overlay.opt.duration")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.sound")}>
                  <Toggle
                    checked={settings.overlaySound ?? true}
                    onChange={(v) => setSettings({ overlaySound: v })}
                    label={t("chat.overlay.opt.sound")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.follows")}>
                  <Toggle
                    checked={settings.overlayShowFollows ?? true}
                    onChange={(v) => setSettings({ overlayShowFollows: v })}
                    label={t("chat.overlay.opt.follows")}
                  />
                </OptRow>
              </OverlayBlock>
            </div>
            <div hidden={source !== "chat"} className="space-y-3">
              <StreamChats settings={settings} setSettings={setSettings} />
              <OverlayBlock
                title={t("chat.overlay.block.chat")}
                url={chatUrl}
                sourceName={t("chat.overlay.source.chat")}
                onTest={() => api.overlayChatTest()}
                testMsg={t("chat.overlay.test.chat")}
              >
                <OptRow label={t("chat.overlay.opt.position")}>
                  <Select
                    className="w-40"
                    value={settings.overlayChatPosition || "bottom"}
                    options={chatPosOpts(t)}
                    onChange={(v) => setSettings({ overlayChatPosition: v })}
                    aria-label={t("chat.overlay.aria.chatPosition")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.fontSize")}>
                  <Slider
                    className="w-40"
                    value={settings.overlayChatSize ?? 22}
                    min={12}
                    max={40}
                    suffix="px"
                    onChange={(v) => setSettings({ overlayChatSize: v })}
                    aria-label={t("chat.display.chatFontSize")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.maxMessages")}>
                  <Slider
                    className="w-40"
                    value={settings.overlayChatMax ?? 12}
                    min={3}
                    max={30}
                    onChange={(v) => setSettings({ overlayChatMax: v })}
                    aria-label={t("chat.overlay.aria.maxMessages")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.fade")}>
                  <Slider
                    className="w-40"
                    value={settings.overlayChatFadeSecs ?? 0}
                    min={0}
                    max={60}
                    suffix="s"
                    onChange={(v) => setSettings({ overlayChatFadeSecs: v })}
                    aria-label={t("chat.overlay.aria.fade")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.badges")}>
                  <Toggle
                    checked={settings.overlayChatBadges ?? true}
                    onChange={(v) => setSettings({ overlayChatBadges: v })}
                    label={t("chat.overlay.aria.badges")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.platformIcon")}>
                  <Toggle
                    checked={settings.overlayChatPlatform ?? true}
                    onChange={(v) => setSettings({ overlayChatPlatform: v })}
                    label={t("chat.overlay.opt.platformIcon")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.hideCommands")}>
                  <Toggle
                    checked={settings.overlayChatHideCommands ?? false}
                    onChange={(v) =>
                      setSettings({ overlayChatHideCommands: v })
                    }
                    label={t("chat.overlay.aria.hideCommands")}
                  />
                </OptRow>
              </OverlayBlock>
            </div>
            <div hidden={source !== "highlight"}>
              <OverlayBlock
                title={t("chat.overlay.block.highlight")}
                url={highlightUrl}
                sourceName={t("chat.overlay.source.highlight")}
                onTest={() => api.overlayHighlightTest()}
                testMsg={t("chat.overlay.test.highlight")}
              >
                <OptRow label={t("chat.overlay.opt.position")}>
                  <Select
                    className="w-40"
                    value={settings.overlayHighlightPosition || "bottom"}
                    options={highlightPosOpts(t)}
                    onChange={(v) =>
                      setSettings({ overlayHighlightPosition: v })
                    }
                    aria-label={t("chat.overlay.aria.highlightPosition")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.duration")}>
                  <Select
                    className="w-40"
                    value={String(settings.overlayHighlightDurationSecs ?? 0)}
                    options={highlightDurOpts(t)}
                    onChange={(v) =>
                      setSettings({ overlayHighlightDurationSecs: Number(v) })
                    }
                    aria-label={t("chat.overlay.aria.highlightDuration")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.theme")}>
                  <Select
                    className="w-40"
                    value={settings.overlayHighlightTheme || "dark"}
                    options={highlightThemeOpts(t)}
                    onChange={(v) =>
                      setSettings({
                        overlayHighlightTheme: v === "light" ? "light" : "dark",
                      })
                    }
                    aria-label={t("chat.overlay.aria.highlightTheme")}
                  />
                </OptRow>
              </OverlayBlock>
            </div>
            <div hidden={source !== "counter"} className="space-y-3">
              <Counters settings={settings} setSettings={setSettings} />
              <OverlayBlock
                title={t("chat.overlay.block.counter")}
                url={info.counterUrl}
                sourceName={t("chat.overlay.source.counter")}
              >
                <OptRow label={t("chat.overlay.opt.position")}>
                  <Select
                    className="w-52"
                    value={settings.overlayCounterPosition}
                    options={counterPosOpts(t)}
                    onChange={(v) => setSettings({ overlayCounterPosition: v })}
                    aria-label={t("chat.overlay.aria.counterPosition")}
                  />
                </OptRow>
                <OptRow label={t("chat.overlay.opt.size")}>
                  <Select
                    className="w-52"
                    value={settings.overlayCounterScale}
                    options={scaleOpts(t)}
                    onChange={(v) => setSettings({ overlayCounterScale: v })}
                    aria-label={t("chat.overlay.aria.counterSize")}
                  />
                </OptRow>
              </OverlayBlock>
            </div>
          </div>
        ))}
    </div>
  );
}
