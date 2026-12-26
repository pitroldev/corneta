import * as Collapsible from "@radix-ui/react-collapsible";
import { matchesSetting } from "../lib/settingsSearch";
import * as RTabs from "@radix-ui/react-tabs";
import {
  AlertTriangle,
  ChevronDown,
  Database,
  Download,
  FileText,
  Keyboard,
  MonitorCog,
  Palette,
  Plug,
  Server,
  Shield,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Modal } from "../components/Modal";
import { Select } from "../components/Select";
import { TelemetrySettingsPanel } from "../components/TelemetryConsent";
import {
  Button,
  Card,
  CopyField,
  EmptyState,
  Input,
  SectionTitle,
  Toggle,
} from "../components/ui";
import { api } from "../lib/api";
import { obsIngestUrl } from "../lib/factory";
import {
  LOCALES,
  LOCALE_LABEL,
  rich,
  useT,
  type MessageKey,
} from "../lib/i18n";
import { useStore } from "../lib/store";
import {
  shortcutErrorKey,
  shortcuts,
  takenByAnother,
  type AppShortcut,
} from "../lib/shortcuts";
import { DesktopShortcutSettings } from "./settings/DesktopShortcutSettings";
import { addStep } from "../lib/telemetry";
import { toast } from "../lib/toast";
import type { AppSettings } from "../lib/types";
import { cn, errMsg } from "../lib/utils";
import { sanitizeHost } from "../lib/validation";
import { draftInputProps, useDraft } from "../lib/useDraft";
import { useHasTray } from "../lib/desktop";
import { useGameChat } from "../lib/useGameChat";
import { BrbPreview, BrbSlateChooser } from "./settings/BrbSettings";
import { ObsTestButton } from "./settings/ObsTestButton";
import {
  BitratePreview,
  BlackScreenPreview,
  FrozenPreview,
  SilentPreview,
  LoudnessPreview,
  LoudnessTarget,
} from "./settings/QualityPreviews";
import { RecordingSettings } from "./settings/RecordingSettings";
import { DeckSettings } from "./settings/DeckSettings";
import {
  Field,
  SecurityFeature,
  SettingRow,
  SubSettings,
} from "./settings/SettingPrimitives";
import { ShortcutCapture } from "./settings/ShortcutCapture";

// Tab IDs are stable deep-link values; only labels are localized.
type SettingsTab = "obs" | "safety" | "general";

const TABS: { id: SettingsTab; labelKey: MessageKey; icon: typeof Plug }[] = [
  { id: "general", labelKey: "settings.tab.general", icon: MonitorCog },
  { id: "safety", labelKey: "settings.tab.safety", icon: Shield },
  { id: "obs", labelKey: "settings.tab.obs", icon: Plug },
];

export function SettingsScreen() {
  const t = useT();
  const config = useStore((s) => s.config);
  const setIngest = useStore((s) => s.setIngest);
  const setSettings = useStore((s) => s.setSettings);
  const load = useStore((s) => s.load);
  const live = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const [filter, setFilter] = useState("");
  const [jump, setJump] = useState<string | null>(null);
  useEffect(() => {
    if (!jump) return;
    // Radix mounts the newly selected panel after the tab change commits.
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(jump === "pair" ? "deck" : jump);
      if (el) {
        const row =
          el.closest("[data-setting-row]") ??
          el.closest("h3")?.parentElement ??
          el;
        const target =
          (jump === "pair" &&
            row.querySelector<HTMLElement>("[data-pair-device]:enabled")) ||
          row.querySelector<HTMLElement>(
            'button:enabled, input:enabled:not([type="hidden"]), select:enabled, textarea:enabled',
          ) ||
          el;
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
      }
      setJump(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [jump]);
  const requestedTab = useStore((s) => s.settingsTab);
  const setSettingsTab = useStore((s) => s.setSettingsTab);

  const [confirmImport, setConfirmImport] = useState(false);
  const [tab, setTab] = useState<SettingsTab>(
    () => (requestedTab as SettingsTab) || "general",
  );
  const [portDraft, setPortDraft] = useState<string | null>(null);
  const [shortcutBusy, setShortcutBusy] = useState(false);
  const [desktopShortcuts, setDesktopShortcuts] = useState<boolean>();
  const gameChat = useGameChat();
  const appShortcuts = shortcuts(gameChat.available);
  const hasTray = useHasTray();
  const shortcutPending = useRef(false);
  useEffect(() => {
    let open = true;
    void api
      .usesDesktopShortcuts()
      .then((desktop) => {
        if (open) setDesktopShortcuts(desktop);
      })
      .catch(() => {
        if (open) setDesktopShortcuts(false);
      });
    return () => {
      open = false;
    };
  }, []);
  const changeShortcut = async (
    { action, key }: AppShortcut,
    value: string,
  ) => {
    if (shortcutPending.current || !config) return;
    if (takenByAnother(config.settings, appShortcuts, key, value)) {
      toast.error(t("settings.hotkey.toast.inUse"));
      return;
    }
    shortcutPending.current = true;
    setShortcutBusy(true);
    try {
      await api.registerShortcut(value, action);
      setSettings({ [key]: value });
    } catch (error) {
      toast.error(t(shortcutErrorKey(error)));
    } finally {
      shortcutPending.current = false;
      setShortcutBusy(false);
    }
  };
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const hostDraft = useDraft(
    config?.ingest.host ?? "",
    (host) => setIngest({ host }),
    sanitizeHost,
  );
  const appDraft = useDraft(config?.ingest.app ?? "", (app) =>
    setIngest({ app }),
  );
  const ingestKeyDraft = useDraft(config?.ingest.key ?? "", (key) =>
    setIngest({ key }),
  );
  const obsPasswordDraft = useDraft(
    config?.settings.obsPassword ?? "",
    (obsPassword) => setSettings({ obsPassword }),
  );

  useEffect(() => {
    if (requestedTab) {
      setTab(requestedTab as SettingsTab);
      setSettingsTab(null);
    }
  }, [requestedTab, setSettingsTab]);

  if (!config) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState title={t("settings.loading.title")}>
          {t("settings.loading.body")}
        </EmptyState>
      </div>
    );
  }
  const options: {
    tab: SettingsTab;
    section: string;
    key: MessageKey;
    terms?: MessageKey;
  }[] = [
    {
      tab: "general",
      section: "logs",
      key: "settings.data.logs.title",
      terms: "settings.log.terms",
    },
    {
      tab: "general",
      section: "theme",
      key: "settings.appearance.lightTheme.title",
    },
    {
      tab: "general",
      section: "pair",
      key: "settings.deck.pair.title",
      terms: "settings.deck.terms",
    },
    ...appShortcuts.map(({ action, label }) => ({
      tab: "general" as const,
      section: "shortcut-" + action,
      key: label,
      terms:
        action === "markMoment"
          ? ("settings.hotkey.terms" as const)
          : undefined,
    })),
    { tab: "obs", section: "obs.ingest", key: "settings.obs.ingest.title" },
    {
      tab: "obs",
      section: "obs.autoconfig",
      key: "settings.obs.autoconfig.title",
    },
    { tab: "obs", section: "obs.password", key: "settings.obs.password.title" },
    {
      tab: "obs",
      section: "obs.autostart",
      key: "settings.obs.autostart.title",
    },
    { tab: "safety", section: "safety", key: "settings.safety.title" },
    { tab: "safety", section: "safety.brb", key: "settings.safety.brb.title" },
    {
      tab: "safety",
      section: "safety.blackScreen",
      key: "settings.safety.blackScreen.title",
    },
    {
      tab: "safety",
      section: "safety.frozen",
      key: "settings.safety.frozen.title",
    },
    {
      tab: "safety",
      section: "safety.silent",
      key: "settings.safety.silent.title",
    },
    {
      tab: "safety",
      section: "safety.bitrate",
      key: "settings.safety.bitrate.title",
    },
    {
      tab: "safety",
      section: "safety.loudness",
      key: "settings.safety.loudness.title",
    },
    {
      tab: "general",
      section: "record",
      key: "settings.record.title",
      terms: "settings.record.terms",
    },
    { tab: "general", section: "hotkey", key: "settings.hotkey.title" },
    { tab: "general", section: "deck", key: "settings.deck.title" },
    { tab: "general", section: "system", key: "settings.system.title" },
    {
      tab: "general",
      section: "system.tray",
      key: "settings.system.tray.title",
    },
    {
      tab: "general",
      section: "system.autostart",
      key: "settings.system.autostart.title",
    },
    ...(gameChat.x11 === null
      ? []
      : [
          {
            tab: "general" as const,
            section: "system.x11",
            key: "settings.system.x11.title" as const,
          },
        ]),
    { tab: "general", section: "appearance", key: "settings.appearance.title" },
    { tab: "general", section: "language", key: "settings.language.title" },
    { tab: "general", section: "data", key: "settings.data.title" },
    {
      tab: "general",
      section: "data.backup",
      key: "settings.data.backup.title",
    },
  ];
  const matches = filter.trim()
    ? options.filter((item) =>
        matchesSetting(filter, t(item.key), item.terms ? t(item.terms) : ""),
      )
    : [];
  function jumpTo(item: (typeof options)[number]) {
    setFilter("");
    setTab(item.tab);
    setJump(item.section);
  }
  const { ingest, settings } = config;
  const portShown = portDraft ?? String(ingest.port);
  const portNum = Number(portShown);
  const portInvalid =
    portShown.trim() === "" ||
    !Number.isInteger(portNum) ||
    portNum < 1 ||
    portNum > 65535;

  const onExport = async () => {
    try {
      if (await api.exportConfig())
        toast.success(t("settings.toast.export.ok"));
    } catch (e) {
      toast.error(t("settings.toast.export.error", { error: String(e) }));
    }
  };
  const onImport = async () => {
    setConfirmImport(false);
    try {
      if (await api.importConfig()) {
        await load(t);
        toast.success(t("settings.toast.import.ok"));
      }
    } catch (e) {
      toast.error(t("settings.toast.import.error", { error: String(e) }));
    }
  };
  const onExportDiagnostics = async () => {
    addStep("diagnostics_export_requested");
    try {
      await api.exportDiagnostics();
    } catch {
      toast.error(t("settings.data.logs.export.error"));
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <SectionTitle
        title={t("settings.header.title")}
        subtitle={t("settings.header.subtitle")}
      />

      <div className="mb-3">
        <Input
          type="search"
          placeholder={t("settings.search")}
          aria-label={t("settings.search")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches[0] && !e.nativeEvent.isComposing) {
              e.preventDefault();
              jumpTo(matches[0]);
            }
            if (e.key === "Escape") setFilter("");
          }}
        />
        {filter.trim() && (
          <div className="mt-1 max-h-52 overflow-y-auto rounded-md border border-border bg-surface p-1">
            {matches.map((item) => (
              <button
                type="button"
                key={item.key}
                onClick={() => jumpTo(item)}
                className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-surface-3"
              >
                <span className="text-ink-muted">
                  {t(TABS.find((x) => x.id === item.tab)!.labelKey)} ›{" "}
                </span>
                {t(item.key)}
              </button>
            ))}
            {!matches.length && (
              <p role="status" className="px-3 py-2 text-sm text-ink-muted">
                {t("settings.noResults")}
              </p>
            )}
          </div>
        )}
      </div>
      <RTabs.Root value={tab} onValueChange={(v) => setTab(v as SettingsTab)}>
        <RTabs.List
          aria-label={t("settings.header.title")}
          className="mb-5 flex flex-wrap gap-2"
        >
          {TABS.map((item) => {
            const Icon = item.icon;
            return (
              <RTabs.Trigger
                key={item.id}
                value={item.id}
                data-on-brass={tab === item.id ? "" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md px-4 py-2 font-display text-sm font-bold transition",
                  "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
                  "data-[state=active]:bg-brass data-[state=active]:text-brass-ink data-[state=active]:pop-brass",
                )}
              >
                <Icon className="size-4" strokeWidth={2.4} /> {t(item.labelKey)}
              </RTabs.Trigger>
            );
          })}
        </RTabs.List>

        <RTabs.Content value="obs">
          <Card className="defer-card mb-4">
            <h3 className="flex items-center gap-2 text-lg">
              <Server className="size-5 text-brass" />{" "}
              <span id="obs.ingest" tabIndex={-1}>
                {t("settings.obs.ingest.title")}
              </span>
            </h3>
            <p className="mt-1 mb-4 text-xs text-ink-faint">
              {rich(t, "settings.obs.ingest.desc", {
                key: (
                  <strong className="text-ink-muted">
                    {t("settings.obs.ingest.desc.key")}
                  </strong>
                ),
              })}
            </p>

            {live && (
              <div className="mb-3 flex items-center gap-2 rounded-md bg-warn/15 px-3 py-2 text-xs font-semibold text-warn">
                <AlertTriangle className="size-4 shrink-0" />
                {t("settings.obs.ingest.liveLock")}
              </div>
            )}

            <div className="rounded-md bg-surface-2 p-3">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-faint">
                {t("settings.obs.paste.label")}
              </span>
              <div className="mt-2 grid gap-2">
                <CopyField
                  label={t("settings.obs.paste.field.server")}
                  value={obsIngestUrl(ingest)}
                />
                <CopyField
                  label={t("settings.obs.paste.field.key")}
                  value={ingest.key}
                  mono
                />
              </div>
            </div>

            <Collapsible.Root
              open={advancedOpen}
              onOpenChange={setAdvancedOpen}
              className="mt-4"
            >
              <Collapsible.Trigger className="group flex w-full items-center gap-2 text-left text-sm font-bold text-ink-muted transition-colors hover:text-ink">
                {t("settings.obs.advanced.trigger")}
                <ChevronDown className="size-4 shrink-0 text-ink-faint transition-transform group-data-[state=open]:rotate-180" />
              </Collapsible.Trigger>
              <Collapsible.Content className="mt-3">
                <p className="mb-3 text-xs text-ink-faint">
                  {t("settings.obs.advanced.desc")}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label={t("settings.obs.advanced.field.host")}>
                    <Input {...draftInputProps(hostDraft)} disabled={live} />
                  </Field>
                  <Field label={t("settings.obs.advanced.field.port")}>
                    <Input
                      type="number"
                      value={portShown}
                      disabled={live}
                      invalid={portInvalid}
                      onChange={(e) => setPortDraft(e.target.value)}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        const port =
                          e.target.value.trim() !== "" && Number.isFinite(v)
                            ? Math.min(65535, Math.max(1, Math.round(v)))
                            : ingest.port;
                        if (port !== ingest.port) setIngest({ port });
                        setPortDraft(null);
                      }}
                    />
                    {portInvalid && (
                      <span className="text-[11px] font-medium text-bad">
                        {t("settings.obs.advanced.port.invalid")}
                      </span>
                    )}
                  </Field>
                  <Field label={t("settings.obs.advanced.field.app")}>
                    <Input {...draftInputProps(appDraft)} disabled={live} />
                  </Field>
                  <Field label={t("settings.obs.advanced.field.localKey")}>
                    <Input
                      {...draftInputProps(ingestKeyDraft)}
                      disabled={live}
                    />
                  </Field>
                </div>
              </Collapsible.Content>
            </Collapsible.Root>
          </Card>

          <Card className="defer-card mb-4">
            <h3 className="flex items-center gap-2 text-lg">
              <Plug className="size-5 text-brass" />{" "}
              <span id="obs.autoconfig" tabIndex={-1}>
                {t("settings.obs.autoconfig.title")}
              </span>
            </h3>
            <p className="mt-1 mb-4 text-xs text-ink-faint">
              {rich(t, "settings.obs.autoconfig.desc", {
                button: (
                  <strong className="text-ink-muted">
                    {t("settings.obs.autoconfig.desc.button")}
                  </strong>
                ),
                path: (
                  <strong className="text-ink-muted">
                    {t("settings.obs.autoconfig.desc.path")}
                  </strong>
                ),
              })}
            </p>
            <div className="divide-y divide-border-soft">
              <SettingRow
                title={
                  <span id="obs.password" tabIndex={-1}>
                    {t("settings.obs.password.title")}
                  </span>
                }
                desc={t("settings.obs.password.desc")}
              >
                <div className="flex flex-col items-end gap-2">
                  <Input
                    type="password"
                    aria-label={t("settings.obs.password.title")}
                    placeholder={t("settings.obs.password.placeholder")}
                    className="w-48"
                    {...draftInputProps(obsPasswordDraft)}
                  />
                  <ObsTestButton />
                </div>
              </SettingRow>
              <SettingRow
                title={
                  <span id="obs.autostart" tabIndex={-1}>
                    {t("settings.obs.autostart.title")}
                  </span>
                }
                desc={t("settings.obs.autostart.desc")}
              >
                <Toggle
                  checked={settings.autoStartObs}
                  onChange={(v) => setSettings({ autoStartObs: v })}
                  label={t("settings.obs.autostart.toggle")}
                />
              </SettingRow>
            </div>
          </Card>
        </RTabs.Content>

        <RTabs.Content value="safety">
          <SafetyOverviewCard settings={settings} onToggle={setSettings} />
          <Card accent>
            <h3 className="mb-1 flex items-center gap-2 text-lg">
              <Shield className="size-5 text-brass" />{" "}
              <span id="safety" tabIndex={-1}>
                {t("settings.safety.title")}
              </span>
            </h3>
            <p className="mb-2 text-xs text-ink-faint">
              {t("settings.safety.desc")}
            </p>
            <div className="divide-y divide-border-soft">
              <div>
                <SecurityFeature
                  preview={<BrbPreview />}
                  on={settings.brbEnabled}
                  title={
                    <span id="safety.brb" tabIndex={-1}>
                      {t("settings.safety.brb.title")}
                    </span>
                  }
                  desc={t("settings.safety.brb.desc")}
                >
                  <Toggle
                    checked={settings.brbEnabled}
                    onChange={(v) => setSettings({ brbEnabled: v })}
                    label={t("settings.safety.brb.title")}
                  />
                </SecurityFeature>
                {settings.brbEnabled && (
                  <SubSettings>
                    <BrbSlateChooser />
                  </SubSettings>
                )}
              </div>

              <div>
                <SecurityFeature
                  preview={<BlackScreenPreview />}
                  on={settings.blackScreenAlert}
                  title={
                    <span id="safety.blackScreen" tabIndex={-1}>
                      {t("settings.safety.blackScreen.title")}
                    </span>
                  }
                  desc={t("settings.safety.blackScreen.desc")}
                >
                  <Toggle
                    checked={settings.blackScreenAlert}
                    onChange={(v) => setSettings({ blackScreenAlert: v })}
                    label={t("settings.safety.blackScreen.title")}
                  />
                </SecurityFeature>
              </div>

              <div>
                <SecurityFeature
                  preview={<FrozenPreview />}
                  on={settings.frozenFrameAlert}
                  title={
                    <span id="safety.frozen" tabIndex={-1}>
                      {t("settings.safety.frozen.title")}
                    </span>
                  }
                  desc={t("settings.safety.frozen.desc")}
                >
                  <Toggle
                    checked={settings.frozenFrameAlert}
                    onChange={(v) => setSettings({ frozenFrameAlert: v })}
                    label={t("settings.safety.frozen.title")}
                  />
                </SecurityFeature>
              </div>

              <div>
                <SecurityFeature
                  preview={<SilentPreview />}
                  on={settings.silentAudioAlert}
                  title={
                    <span id="safety.silent" tabIndex={-1}>
                      {t("settings.safety.silent.title")}
                    </span>
                  }
                  desc={t("settings.safety.silent.desc")}
                >
                  <Toggle
                    checked={settings.silentAudioAlert}
                    onChange={(v) => setSettings({ silentAudioAlert: v })}
                    label={t("settings.safety.silent.title")}
                  />
                </SecurityFeature>
              </div>

              <div>
                <SecurityFeature
                  preview={<BitratePreview />}
                  on={settings.autoBitrate}
                  title={
                    <span id="safety.bitrate" tabIndex={-1}>
                      {t("settings.safety.bitrate.title")}
                    </span>
                  }
                  desc={t("settings.safety.bitrate.desc")}
                >
                  <Toggle
                    checked={settings.autoBitrate}
                    onChange={(v) => setSettings({ autoBitrate: v })}
                    label={t("settings.safety.bitrate.title")}
                  />
                </SecurityFeature>
              </div>

              <div>
                <SecurityFeature
                  preview={<LoudnessPreview />}
                  on={settings.loudnessNormalize}
                  title={
                    <span id="safety.loudness" tabIndex={-1}>
                      {t("settings.safety.loudness.title")}
                    </span>
                  }
                  desc={t("settings.safety.loudness.desc")}
                >
                  <Toggle
                    checked={settings.loudnessNormalize}
                    onChange={(v) => setSettings({ loudnessNormalize: v })}
                    label={t("settings.safety.loudness.title")}
                  />
                </SecurityFeature>
                {settings.loudnessNormalize && (
                  <SubSettings>
                    <LoudnessTarget />
                  </SubSettings>
                )}
              </div>
            </div>
          </Card>
        </RTabs.Content>

        <RTabs.Content value="general">
          <div id="record" tabIndex={-1}>
            <RecordingSettings />
          </div>
          <Card className="defer-card mb-4">
            <h3 className="mb-1 flex items-center gap-2 text-lg">
              <Keyboard className="size-5 text-brass" />{" "}
              <span id="hotkey" tabIndex={-1}>
                {t("settings.hotkey.title")}
              </span>
            </h3>
            {desktopShortcuts ? (
              <DesktopShortcutSettings shortcuts={appShortcuts} />
            ) : (
              desktopShortcuts === false && (
                <>
                  <p className="mb-3 text-xs text-ink-faint">
                    {t("settings.hotkey.desc")}
                  </p>
                  <div className="space-y-2.5">
                    {appShortcuts.map((shortcut) => (
                      <div
                        data-setting-row
                        key={shortcut.action}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span
                          tabIndex={-1}
                          id={`shortcut-${shortcut.action}`}
                          className="w-44 shrink-0 text-sm text-ink-muted"
                        >
                          {t(shortcut.label)}
                        </span>
                        <ShortcutCapture
                          labelledBy={`shortcut-${shortcut.action}`}
                          value={settings[shortcut.key]}
                          disabled={shortcutBusy}
                          onChange={(value) =>
                            void changeShortcut(shortcut, value)
                          }
                        />
                        {settings[shortcut.key] && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={shortcutBusy}
                            aria-label={t("components.shortcuts.clear", {
                              action: t(shortcut.label),
                            })}
                            onClick={() => void changeShortcut(shortcut, "")}
                          >
                            <X className="size-4" />{" "}
                            {t("settings.hotkey.clear")}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )
            )}
          </Card>

          <div id="deck" tabIndex={-1}>
            <DeckSettings />
          </div>

          <Card className="defer-card mb-4">
            <h3 className="mb-1 flex items-center gap-2 text-lg">
              <MonitorCog className="size-5 text-brass" />{" "}
              <span id="system" tabIndex={-1}>
                {t("settings.system.title")}
              </span>
            </h3>
            <div className="divide-y divide-border-soft">
              <SettingRow
                title={
                  <span id="system.tray" tabIndex={-1}>
                    {t("settings.system.tray.title")}
                  </span>
                }
                desc={t(
                  hasTray
                    ? "settings.system.tray.desc"
                    : "settings.system.tray.missing",
                )}
              >
                <Toggle
                  checked={settings.minimizeToTray}
                  onChange={(v) => setSettings({ minimizeToTray: v })}
                  label={t("settings.system.tray.toggle")}
                />
              </SettingRow>
              <SettingRow
                title={
                  <span id="system.autostart" tabIndex={-1}>
                    {t("settings.system.autostart.title")}
                  </span>
                }
                desc={t("settings.system.autostart.desc")}
              >
                <Toggle
                  checked={settings.autostart}
                  onChange={(v) => setSettings({ autostart: v })}
                  label={t("settings.system.autostart.toggle")}
                />
              </SettingRow>
              {gameChat.x11 !== null && (
                <SettingRow
                  title={
                    <span id="system.x11" tabIndex={-1}>
                      {t("settings.system.x11.title")}
                    </span>
                  }
                  desc={t("settings.system.x11.desc")}
                >
                  <Toggle
                    checked={gameChat.x11}
                    onChange={(on) =>
                      void api
                        .openThroughX11(on)
                        .catch((error: unknown) => toast.error(errMsg(error)))
                    }
                    label={t("settings.system.x11.title")}
                  />
                </SettingRow>
              )}
            </div>
          </Card>

          <Card className="defer-card mb-4">
            <h3 className="mb-1 flex items-center gap-2 text-lg">
              <Palette className="size-5 text-brass" />{" "}
              <span id="appearance" tabIndex={-1}>
                {t("settings.appearance.title")}
              </span>
            </h3>
            <div className="divide-y divide-border-soft">
              <SettingRow
                title={
                  <span id="theme" tabIndex={-1}>
                    {t("settings.appearance.lightTheme.title")}
                  </span>
                }
              >
                <Toggle
                  checked={settings.theme === "light"}
                  onChange={(v) => setSettings({ theme: v ? "light" : "dark" })}
                  label={t("settings.appearance.lightTheme.toggle")}
                />
              </SettingRow>

              {/* Language names use their own language so users can recover from an accidental locale choice. */}
              <SettingRow
                title={
                  <span id="language" tabIndex={-1}>
                    {t("settings.language.title")}
                  </span>
                }
                desc={t("settings.language.desc")}
              >
                <Select
                  className="w-48 shrink-0"
                  aria-label={t("settings.language.title")}
                  value={settings.language}
                  onChange={(v) =>
                    setSettings({ language: v as AppSettings["language"] })
                  }
                  options={[
                    { value: "auto", label: t("settings.language.auto") },
                    ...LOCALES.map((l) => ({
                      value: l,
                      label: LOCALE_LABEL[l],
                    })),
                  ]}
                />
              </SettingRow>
            </div>
          </Card>

          <Card>
            <h3 className="mb-1 flex items-center gap-2 text-lg">
              <Database className="size-5 text-brass" />{" "}
              <span id="data" tabIndex={-1}>
                {t("settings.data.title")}
              </span>
            </h3>
            <TelemetrySettingsPanel />
            <div className="divide-y divide-border-soft">
              <SettingRow
                title={
                  <span id="data.backup" tabIndex={-1}>
                    {t("settings.data.backup.title")}
                  </span>
                }
                desc={t("settings.data.backup.desc")}
              >
                <div className="flex gap-2">
                  <Button variant="subtle" size="sm" onClick={onExport}>
                    <Download className="size-4" />{" "}
                    {t("settings.data.backup.export")}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    aria-haspopup="dialog"
                    onClick={() => setConfirmImport(true)}
                  >
                    <Upload className="size-4" />{" "}
                    {t("settings.data.backup.import")}
                  </Button>
                </div>
              </SettingRow>
              <SettingRow
                title={
                  <span id="logs" tabIndex={-1}>
                    {t("settings.data.logs.title")}
                  </span>
                }
                desc={t("settings.data.logs.desc")}
              >
                <div className="flex gap-2">
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => void onExportDiagnostics()}
                  >
                    <Download className="size-4" aria-hidden />{" "}
                    {t("settings.data.logs.export")}
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    onClick={() => void api.openLogsDir()}
                  >
                    <FileText className="size-4" aria-hidden />{" "}
                    {t("settings.data.logs.open")}
                  </Button>
                </div>
              </SettingRow>
            </div>
          </Card>
        </RTabs.Content>
      </RTabs.Root>
      {confirmImport && (
        <Modal
          title={t("settings.data.backup.import.confirm")}
          onClose={() => setConfirmImport(false)}
          className="max-w-md"
        >
          <Card>
            <h2 aria-hidden="true" className="text-lg font-bold">
              {t("settings.data.backup.import.confirm")}
            </h2>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button onClick={() => setConfirmImport(false)}>
                {t("settings.data.backup.import.cancel")}
              </Button>
              <Button variant="danger" onClick={onImport}>
                {t("settings.data.backup.import.choose")}
              </Button>
            </div>
          </Card>
        </Modal>
      )}
    </div>
  );
}

const SAFETY_BREAKERS: readonly {
  key: keyof Pick<
    AppSettings,
    | "brbEnabled"
    | "autoBitrate"
    | "blackScreenAlert"
    | "frozenFrameAlert"
    | "silentAudioAlert"
    | "loudnessNormalize"
  >;
  labelKey: MessageKey;
}[] = [
  { key: "brbEnabled", labelKey: "settings.safety.overview.brb" },
  { key: "autoBitrate", labelKey: "settings.safety.overview.bitrate" },
  { key: "blackScreenAlert", labelKey: "settings.safety.overview.blackScreen" },
  { key: "frozenFrameAlert", labelKey: "settings.safety.overview.frozen" },
  { key: "silentAudioAlert", labelKey: "settings.safety.overview.silent" },
  { key: "loudnessNormalize", labelKey: "settings.safety.overview.loudness" },
];

function SafetyOverviewCard({
  settings,
  onToggle,
}: {
  settings: AppSettings;
  onToggle: (patch: Partial<AppSettings>) => void;
}) {
  const t = useT();
  const armedCount = SAFETY_BREAKERS.filter(
    (item) => settings[item.key],
  ).length;
  return (
    <Card className="mb-4 border border-border-soft p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-display text-base font-extrabold">
          <Shield className="size-4 text-brass" aria-hidden />
          {t("settings.safety.overview.title")}
        </span>
        <span
          className={cn(
            "rounded-sm border px-2 py-0.5 text-[11px] font-bold tabular-nums",
            armedCount > 0
              ? "border-ok/35 bg-ok/12 text-ok"
              : "border-border-soft bg-surface-2 text-ink-muted",
          )}
        >
          {t("settings.safety.overview.count", {
            armed: armedCount,
            total: SAFETY_BREAKERS.length,
          })}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SAFETY_BREAKERS.map((item) => {
          const on = settings[item.key];
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle({ [item.key]: !on })}
              className={cn(
                "flex flex-col gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors",
                on
                  ? "border-ok/40 bg-ok/10 hover:bg-ok/15"
                  : "border-border-soft bg-surface-2 hover:bg-surface-3",
              )}
            >
              <span className="truncate text-xs font-bold text-ink">
                {t(item.labelKey)}
              </span>
              <span
                className={cn(
                  "text-[11px] font-bold",
                  on ? "text-ok" : "text-ink-faint",
                )}
              >
                {on
                  ? `● ${t("settings.safety.state.armed")}`
                  : t("settings.safety.state.off")}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
