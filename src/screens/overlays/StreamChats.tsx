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
  const hidden = settings.overlayChatHidden;
  const sources = settings.chatSources.filter(
    (source) => source.enabled && source.value.trim(),
  );
  if (sources.length < 2 && !sources.some(({ id }) => hidden.includes(id)))
    return null;
  return (
    <section>
      <h4 className="text-sm font-bold">{t("chat.overlay.chats.title")}</h4>
      <p className="text-xs text-ink-muted">{t("chat.overlay.chats.hint")}</p>
      <ul className="mt-1 grid gap-x-8 @min-[640px]:grid-cols-2">
        {sources.map((source) => {
          const shown = !hidden.includes(source.id);
          const platform =
            chatProvider(source.platform)?.name ?? source.platform;
          return (
            <li key={source.id} className="flex min-h-12 items-center gap-2.5">
              <PlatformGlyph id={source.platform} size={24} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[13px] font-bold">{platform}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {srcLabel(source)}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-xs font-bold",
                  shown ? "text-ink" : "text-ink-muted",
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
