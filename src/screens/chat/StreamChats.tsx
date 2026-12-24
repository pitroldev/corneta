import { PlatformGlyph, Toggle } from "../../components/ui";
import { srcLabel } from "../../lib/chatSend";
import { useT } from "../../lib/i18n";
import type { AppSettings } from "../../lib/types";
import { cn } from "../../lib/utils";
import { chatProvider } from "../../platforms";

/** Which chats viewers see on the stream. The app keeps reading every one of them. */
export function StreamChats({
  settings,
  setSettings,
}: {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
}) {
  const t = useT();
  const hidden = settings.overlayChatHidden ?? [];
  const sources = (settings.chatSources ?? []).filter(
    (source) => source.enabled && source.value.trim(),
  );
  if (sources.length < 2 && !sources.some(({ id }) => hidden.includes(id)))
    return null;
  return (
    <section className="rounded-md bg-surface-2/60 p-2.5 ring-1 ring-border">
      <h4 className="text-[11px] font-bold uppercase tracking-wide text-brass">
        {t("chat.overlay.chats.title")}
      </h4>
      <p className="mb-2 mt-1 text-xs text-ink-muted">
        {t("chat.overlay.chats.hint")}
      </p>
      <ul className="flex flex-col gap-2">
        {sources.map((source) => {
          const shown = !hidden.includes(source.id);
          const platform =
            chatProvider(source.platform)?.name ?? source.platform;
          return (
            <li
              key={source.id}
              className={cn(
                "flex items-center gap-3 rounded-md border border-l-4 border-border-soft bg-surface px-3 py-2",
                shown ? "border-l-ok" : "border-l-border",
              )}
            >
              <PlatformGlyph id={source.platform} size={28} />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-bold">
                  {platform}
                </span>
                <span className="block truncate text-xs text-ink-faint">
                  {srcLabel(source)}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-xs font-bold",
                  shown ? "text-ink-muted" : "text-ink-faint",
                )}
              >
                {t(
                  shown
                    ? "chat.overlay.chats.shown"
                    : "chat.overlay.chats.hidden",
                )}
              </span>
              <Toggle
                checked={shown}
                onChange={(show) =>
                  setSettings({
                    overlayChatHidden: show
                      ? hidden.filter((id) => id !== source.id)
                      : [...hidden, source.id],
                  })
                }
                label={t("chat.overlay.chats.toggle", {
                  platform,
                  name: srcLabel(source),
                })}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
