import { Bell, Eye, LogIn, Tv2 } from "lucide-react";
import { chatProvider } from "../../platforms";
import { type Translate } from "../../lib/chatSend";
import { type MessageKey } from "../../lib/i18n";
import type { AlertSourceKind } from "../../lib/types";

export type ConfigTab = "canais" | "conta" | "alertas" | "exibicao";

export const CONFIG_TABS: {
  id: ConfigTab;
  labelKey: MessageKey;
  icon: typeof Tv2;
}[] = [
  { id: "canais", labelKey: "chat.config.tab.channels", icon: Tv2 },
  { id: "conta", labelKey: "chat.config.tab.account", icon: LogIn },
  { id: "alertas", labelKey: "chat.config.tab.alerts", icon: Bell },
  { id: "exibicao", labelKey: "chat.config.tab.display", icon: Eye },
];

export const statusDot = (status: string) =>
  status === "connected"
    ? "bg-ok"
    : status === "error"
      ? "bg-bad"
      : status === "waiting"
        ? "bg-warn animate-pulse"
        : "bg-ink-faint";

export const statusLabel = (t: Translate, status: string) =>
  status === "connected"
    ? t("chat.status.label.live")
    : status === "error"
      ? t("chat.status.label.dropped")
      : status === "waiting"
        ? t("chat.status.label.waiting")
        : t("chat.status.label.connecting");

export const statusExplain = (
  t: Translate,
  platform: string,
  status: string,
) => {
  const copy = chatProvider(platform)?.copy;
  if (status === "waiting")
    return t(copy?.waiting ?? "chat.status.explain.waiting");
  if (status === "error") return t(copy?.error ?? "chat.status.explain.error");
  return t("chat.status.explain.connecting");
};

export const ALERT_META: Record<
  AlertSourceKind,
  { label: string; placeholder: string; hintKey: MessageKey }
> = {
  streamlabs: {
    label: "Streamlabs",
    placeholder: "Socket API Token",
    hintKey: "chat.alertsrc.hint.streamlabs",
  },
  streamelements: {
    label: "StreamElements",
    placeholder: "JWT Token",
    hintKey: "chat.alertsrc.hint.streamelements",
  },
};

const STOPPED = new Set(["error", "disconnected", "invalid-token"]);

/** The alert services that stopped, by name. */
export const stoppedAlertSources = (
  statuses: Record<string, { status: string }>,
): string[] =>
  Object.entries(statuses)
    .filter(([, { status }]) => STOPPED.has(status))
    // Status keys use the source name, falling back to its backend kind.
    .map(([name]) =>
      name in ALERT_META ? ALERT_META[name as AlertSourceKind].label : name,
    );

export const ALERT_STATUS: Record<string, MessageKey> = {
  connected: "chat.alertsrc.status.live",
  error: "chat.alertsrc.status.error",
  disconnected: "chat.alertsrc.status.dropped",
  "invalid-token": "chat.alertsrc.status.invalidToken",
};
