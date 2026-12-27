"use client";

import { useState, useSyncExternalStore } from "react";
import {
  isSiteTelemetryOptedOut,
  setSiteTelemetryEnabled,
  subscribeToSiteTelemetryPreference,
} from "@/lib/client/telemetry";
import type { Locale } from "@/lib/i18n";

const COPY = {
  "pt-BR": {
    enabled: "As métricas sem cookies estão ativas neste navegador.",
    disabled: "As métricas estão desativadas neste navegador.",
    enable: "Ativar métricas",
    disable: "Desativar métricas",
  },
  en: {
    enabled: "Cookieless metrics are active in this browser.",
    disabled: "Metrics are disabled in this browser.",
    enable: "Enable metrics",
    disable: "Disable metrics",
  },
  es: {
    enabled: "Las métricas sin cookies están activas en este navegador.",
    disabled: "Las métricas están desactivadas en este navegador.",
    enable: "Activar métricas",
    disable: "Desactivar métricas",
  },
} as const;

export function TelemetryPreference({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  const optedOut = useSyncExternalStore(
    subscribeToSiteTelemetryPreference,
    isSiteTelemetryOptedOut,
    // Keep the server and first client render identical, conservatively assuming opt-out.
    () => true,
  );
  const [saving, setSaving] = useState(false);

  const toggle = () => {
    if (saving) return;
    setSaving(true);
    void setSiteTelemetryEnabled(optedOut).finally(() => setSaving(false));
  };

  return (
    <div className="mt-5 bg-paper p-5">
      <p aria-live="polite">{optedOut ? copy.disabled : copy.enabled}</p>
      <button
        className="mt-3 min-h-11 bg-brass px-4 py-2 font-extrabold text-ink hover:bg-ink hover:text-cream disabled:cursor-wait disabled:opacity-60"
        type="button"
        disabled={saving}
        aria-pressed={optedOut === false}
        onClick={toggle}
      >
        {optedOut ? copy.enable : copy.disable}
      </button>
    </div>
  );
}
