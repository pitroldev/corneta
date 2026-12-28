import type { ReactNode } from "react";
import { Eye, RefreshCw } from "lucide-react";
import { Button, Hint, PlatformGlyph, Toggle } from "../../components/ui";
import {
  audienceStartedAt,
  audienceStatusText,
  audienceTotal,
  embeddedAudienceText,
  showAudience,
} from "../../lib/audience";
import type { ChatChannel, PlatformChat } from "../../lib/chatPlatforms";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { chatProvider } from "../../platforms";
import { ModeChips } from "./ChatSide";
import { statusExplain } from "./constants";
import { useChannelsChanged } from "./useChatPlatforms";

/** Every channel of the chat: how it is, who watches it and the restrictions it has on. */
export function ChannelList({
  platforms,
  connected,
  connectLabel,
  connecting,
  onConnect,
  children,
}: {
  platforms: readonly PlatformChat[];
  connected: boolean;
  connectLabel: string;
  connecting: boolean;
  onConnect: () => void;
  /** Where the channels change, next to the button that connects them. */
  children: ReactNode;
}) {
  const { t, fmt } = useI18n();
  const viewers = useStore((s) => s.viewers);
  const audience = useStore((s) => s.config?.settings.chatShowViewers ?? true);
  const setSettings = useStore((s) => s.setSettings);
  const changed = useChannelsChanged();
  const total = audienceTotal(viewers, fmt);
  return (
    <div className="flex flex-col gap-3">
      {connected && showAudience(viewers) && (
        <div className="flex min-h-8 items-center gap-2 font-bold">
          <Eye className="size-4 shrink-0 text-ink-faint" aria-hidden />
          {audience
            ? t("chat.viewers.count", { n: total })
            : t("chat.display.viewers")}
          {audience && total !== fmt.num(viewers.total) && (
            <Hint text={t("audience.partial")} />
          )}
          <span className="ml-auto flex">
            <Toggle
              checked={audience}
              onChange={(chatShowViewers) => setSettings({ chatShowViewers })}
              label={t("chat.display.viewers")}
            />
          </span>
        </div>
      )}
      {platforms.length === 0 ? (
        <p className="text-ink-muted">{t("chat.status.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {platforms.flatMap(({ channels }) =>
            channels.map((channel) => (
              <Channel
                key={channel.key}
                channel={channel}
                audience={audience}
              />
            )),
          )}
        </ul>
      )}
      {changed && (
        <p className="text-xs text-ink-muted">{t("chat.channels.pending")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {platforms.length > 0 && (
          <Button
            size="sm"
            loading={connecting}
            onClick={onConnect}
            className="bg-surface-3"
          >
            {!connecting && <RefreshCw className="size-3.5" aria-hidden />}
            {connected ? t("chat.action.reconnect") : connectLabel}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}

function Channel({
  channel: { key, platform, name, state, audience: item },
  audience,
}: {
  channel: ChatChannel;
  audience: boolean;
}) {
  const { t, fmt } = useI18n();
  const modes = useStore((s) => s.chatSide[key]?.modes);
  const watched = audience ? item : undefined;
  const startedAt = audienceStartedAt(watched?.startedAt, { t, fmt });
  const lines = [
    state && state !== "connected" && statusExplain(t, platform, state),
    watched?.audienceStatus &&
      (watched.audienceStatus !== "live" || watched.viewers === null) &&
      (embeddedAudienceText(watched, { t, fmt }) ??
        audienceStatusText(watched, t)),
    watched?.title,
    startedAt,
  ].filter(Boolean);
  return (
    <li className="flex items-start gap-2.5">
      <PlatformGlyph id={platform} size={26} />
      <div className="min-w-0 flex-1">
        <div className="flex min-h-[26px] items-center gap-2 font-bold">
          <span className="min-w-0 flex-1 wrap-anywhere">
            <span className="sr-only">
              {chatProvider(platform)?.name ?? platform}
            </span>{" "}
            {name}
          </span>
          {!!watched?.viewers && (
            <span className="font-display tabular-nums text-ink-muted">
              {fmt.num(watched.viewers)}
            </span>
          )}
        </div>
        {lines.map((line) => (
          <p
            key={line as string}
            className="text-xs leading-relaxed text-ink-muted wrap-anywhere"
          >
            {line}
          </p>
        ))}
        <div className="mt-1 flex flex-wrap gap-1 empty:hidden">
          <ModeChips modes={modes} />
        </div>
      </div>
    </li>
  );
}
