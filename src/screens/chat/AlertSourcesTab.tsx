import { useState } from "react";
import { Bell, Plus, X } from "lucide-react";
import { Button } from "../../components/ui";
import { bold, useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { AlertSource, AlertSourceKind } from "../../lib/types";
import { errMsg, uid } from "../../lib/utils";
import { AlertSourceCard } from "./AlertSourceCard";
import { ALERT_META } from "./constants";

/** The services that bring donations into the alerts. */
export function AlertSourcesTab() {
  const t = useT();
  const sources = useStore((s) => s.config?.settings.alertSources) ?? [];
  const connected = useStore((s) => s.chatConnected);
  const statuses = useStore((s) => s.alertStatuses);
  const setSettings = useStore((s) => s.setSettings);
  const setAlertToken = useStore((s) => s.setAlertToken);
  const [adding, setAdding] = useState(false);

  const add = (kind: AlertSourceKind) => {
    setSettings({
      alertSources: [
        ...sources,
        { id: uid("alert"), kind, name: "", enabled: true },
      ],
    });
    setAdding(false);
  };
  const update = (id: string, patch: Partial<AlertSource>) =>
    setSettings({
      alertSources: sources.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    });
  const remove = async (id: string) => {
    try {
      await useStore.getState().clearAlertToken(id);
      const current = useStore.getState().config?.settings.alertSources ?? [];
      setSettings({
        alertSources: current.filter((source) => source.id !== id),
      });
    } catch (error) {
      toast.error(errMsg(error));
    }
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wide text-ink-faint">
          {t("chat.alertsrc.section")}
        </h4>
        <Button
          variant={adding ? "ghost" : "subtle"}
          size="sm"
          onClick={() => setAdding(!adding)}
        >
          {adding ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
          {adding ? t("chat.common.cancel") : t("chat.alertsrc.add")}
        </Button>
      </div>
      <p className="mb-2 text-xs text-ink-faint">
        {bold(t, "chat.alertsrc.lede")}
      </p>

      {adding && (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-md bg-surface-2 p-2">
          <span className="px-1 text-xs font-bold text-ink-faint">
            {t("chat.channels.which")}
          </span>
          {(Object.keys(ALERT_META) as AlertSourceKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => add(kind)}
              className="flex min-h-9 items-center gap-1.5 rounded-md bg-surface px-2.5 text-xs font-bold transition-colors hover:bg-surface-3"
            >
              <Bell className="size-3.5 text-brass" aria-hidden />
              {ALERT_META[kind].label}
            </button>
          ))}
        </div>
      )}

      {sources.length === 0 ? (
        <div className="rounded-md border-2 border-dashed border-border bg-surface-2 px-3 py-5 text-center text-sm text-ink-muted">
          {bold(t, "chat.alertsrc.empty")}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sources.map((source) => (
            <AlertSourceCard
              key={source.id}
              src={source}
              status={
                connected
                  ? statuses[source.name.trim() || source.kind]?.status
                  : undefined
              }
              onChange={(patch) => update(source.id, patch)}
              onRemove={() => void remove(source.id)}
              onToken={(token) => setAlertToken(source.id, token)}
            />
          ))}
        </div>
      )}
    </>
  );
}
