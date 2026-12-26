import {
  Bell,
  Check,
  Copy,
  MonitorPlay,
  Palette,
  RefreshCw,
  Tv2,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Select } from "../../components/Select";
import { Slider } from "../../components/Slider";
import { Button, Toggle } from "../../components/ui";
import { api, type OverlayInfo } from "../../lib/api";
import { useStore } from "../../lib/store";
import { Modal } from "../../components/Modal";
import { bold, useT } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import type { AppSettings } from "../../lib/types";
import { useCounters } from "../../lib/useCounters";
import { errMsg } from "../../lib/utils";
import { SURFACES, type Surface } from "../../overlay/look";
import {
  chatPosOpts,
  counterPosOpts,
  highlightDurOpts,
  highlightPosOpts,
  highlightThemeOpts,
  overlayPosOpts,
  scaleOpts,
} from "./constants";
import { Counters } from "./Counters";
import { regionOf, SCENES } from "./look/scenes";
import type { SectionId } from "./look/parts";
import { OverlayLook } from "./OverlayLook";
import { OptRow } from "./primitives";
import { StreamChats } from "./StreamChats";

const OverlayPreview = lazy(() => import("./look/OverlayPreview"));
const OverlayStudio = lazy(() => import("./look/OverlayStudio"));

/** OBS takes a moment to open a page again after its address changes, and some only after it restarts. */
const REOPENED_MS = [1500, 4000, 5500];

function OverlayBlock({
  title,
  url,
  sourceName,
  outdated,
  asleep,
  onAdded,
  onTest,
  testMsg,
  onLook,
  children,
}: {
  title: string;
  url: string;
  sourceName?: string;
  /** OBS has it open in a way that ignores some of these settings. */
  outdated: boolean;
  /** OBS has it and only shows it after it starts again. */
  asleep: boolean;
  onAdded: () => void;
  /** Sends an example to OBS; the counter already shows its real number there. */
  onTest?: () => Promise<void>;
  testMsg?: string;
  /** Opens the style editor, where the block has no card of its own for it. */
  onLook?: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  const live = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const install = useRef<HTMLDetailsElement>(null);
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
      .then(() => {
        toast.success(
          t("chat.overlay.added.toast", { block: title.toLowerCase() }),
        );
        onAdded();
      })
      .catch((e) => toast.error(errMsg(e)));
  const update = async () => {
    try {
      if (await api.overlayObsUpdateSource(url)) {
        toast.success(
          t("chat.overlay.updated.toast", { block: title.toLowerCase() }),
        );
        onAdded();
        return;
      }
      // Another program may have it, or an OBS that Corneta is not linked to.
      toast.error(t("chat.overlay.updated.none"));
    } catch (e) {
      toast.error(errMsg(e));
    }
    install.current?.setAttribute("open", "");
  };
  const test = () =>
    onTest?.()
      .then(() => testMsg && toast.success(testMsg))
      .catch((e) => toast.error(errMsg(e)));
  return (
    <div className="rounded-md bg-surface-2/60 p-2.5 ring-1 ring-border">
      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-brass">
        {title}
      </div>
      {outdated && (
        <div className="mb-2 flex items-center gap-3 rounded-md border-l-4 border-warn bg-surface px-3 py-2.5">
          <p className="min-w-0 flex-1 text-xs">
            {bold(t, "chat.overlay.outdated")}
          </p>
          <Button variant="primary" size="sm" onClick={() => void update()}>
            <RefreshCw className="size-3.5" /> {t("overlay.update")}
          </Button>
        </div>
      )}
      {asleep && (
        <p className="mb-2 rounded-md border-l-4 border-warn bg-surface px-3 py-2.5 text-xs">
          {bold(t, live ? "chat.overlay.asleep.live" : "chat.overlay.asleep")}
        </p>
      )}
      <details ref={install} className="mb-2">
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
          <Tv2 className="size-3.5" /> {t("chat.overlay.addToObs")}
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
        {onLook && (
          <Button
            variant="primary"
            size="sm"
            className="ml-auto"
            onClick={onLook}
          >
            <Palette className="size-4" /> {t("chat.look.open")}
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
    </div>
  );
}

/** Wide and low, so the choices under it stay on screen. */
const FRAME = { width: 960, height: 380 };

/** The corner of the stream where the overlay is, as OBS draws it. */
function LivePreview({
  surface,
  settings,
}: {
  surface: Surface;
  settings: AppSettings;
}) {
  const all = useCounters();
  const counters = useMemo(() => all.filter(({ shown }) => shown), [all]);
  return (
    <div
      className="overflow-hidden rounded-md bg-night"
      style={{ aspectRatio: `${FRAME.width} / ${FRAME.height}` }}
    >
      <Suspense>
        <OverlayPreview
          surface={surface}
          settings={settings}
          region={regionOf(settings, surface, FRAME)}
          picture={SCENES.night}
          counters={counters}
        />
      </Suspense>
    </div>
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
  const [source, select] = useState<Surface>("chat");
  const [studio, setStudio] = useState<{ section?: SectionId } | null>(null);
  const enabled = settings.overlayEnabled ?? false;
  const [info, setInfo] = useState<OverlayInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);

  const fetchInfo = useCallback(async () => {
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
    if (!enabled) return;
    void fetchInfo();
    const onFocus = () => void fetchInfo();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [enabled, fetchInfo]);

  const asleep = !!info?.asleep.length;
  useEffect(() => {
    if (!asleep) return;
    const waiting = setInterval(() => void fetchInfo(), 2000);
    return () => clearInterval(waiting);
  }, [asleep, fetchInfo]);

  const refresh = () =>
    REOPENED_MS.forEach((ms) => setTimeout(() => void fetchInfo(), ms));
  const block = (surface: Surface) => ({
    title: t(`chat.overlay.block.${surface}`),
    outdated: info?.outdated.includes(surface) ?? false,
    asleep: info?.asleep.includes(surface) ?? false,
    onAdded: refresh,
  });

  const toggle = async (on: boolean) => {
    setSettings({ overlayEnabled: on });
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
        (!info ? (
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
              {SURFACES.map((key) => (
                <Button
                  key={key}
                  size="sm"
                  aria-pressed={source === key}
                  variant={source === key ? "primary" : "subtle"}
                  onClick={() => select(key)}
                >
                  {t(`chat.overlay.block.${key}`)}
                </Button>
              ))}
            </div>
            <LivePreview surface={source} settings={settings} />
            <div hidden={source !== "alerts"}>
              <OverlayBlock
                {...block("alerts")}
                url={info.url}
                onLook={() => setStudio({})}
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
              <OverlayLook
                settings={settings}
                setSettings={setSettings}
                onOpen={(section) => setStudio({ section })}
              />
              <StreamChats settings={settings} setSettings={setSettings} />
              <OverlayBlock
                {...block("chat")}
                url={info.chatUrl}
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
                {...block("highlight")}
                url={info.highlightUrl}
                onLook={() => setStudio({})}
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
                {...block("counter")}
                url={info.counterUrl}
                onLook={() => setStudio({})}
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
      {studio && (
        <Suspense>
          <OverlayStudio
            settings={settings}
            setSettings={setSettings}
            surface={source}
            section={studio.section}
            onClose={() => setStudio(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
