import { useMemo, useState } from "react";
import { ExternalLink, Plug, Search } from "lucide-react";
import type { ChatView } from "../../components/ChatFeed";
import { Button, IconButton } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { chatLetters } from "../../lib/liveLayout";
import { useStore } from "../../lib/store";
import { cn } from "../../lib/utils";
import { ChatComposer } from "../chat/ChatComposer";
import { LiveChatFeed } from "../chat/LiveFeeds";
import { useChatActions } from "../chat/useChatActions";
import { useConnectChat } from "../chat/useConnectChat";

/** Every chat in one, next to the live. */
export function SideChat({ big }: { big: boolean }) {
  const t = useT();
  const connected = useStore((s) => s.chatConnected);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const [searching, setSearching] = useState(false);
  return (
    <section
      aria-label={t("golive.chat.title")}
      className={cn(
        "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg bg-surface",
        big && "col-start-2 row-span-full",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center gap-0.5 border-b border-border-soft",
          big ? "h-12 pl-4 pr-2" : "h-11 pl-3.5 pr-1.5",
        )}
      >
        <h3 className={cn("flex-1", big ? "text-lg" : "text-base")}>
          {t("golive.chat.title")}
        </h3>
        {connected && (
          <IconButton
            label={t("chat.feed.search")}
            on={searching}
            aria-pressed={searching}
            onClick={() => setSearching(!searching)}
          >
            <Search className="size-4" />
          </IconButton>
        )}
        <IconButton
          label={t("golive.chat.openAll")}
          onClick={() => requestNavigate("chat")}
        >
          <ExternalLink className="size-4" />
        </IconButton>
      </div>
      {connected ? (
        <Feed
          big={big}
          searching={searching}
          onCloseSearch={() => setSearching(false)}
        />
      ) : (
        <Disconnected />
      )}
    </section>
  );
}

function Feed({
  big,
  searching,
  onCloseSearch,
}: {
  big: boolean;
  searching: boolean;
  onCloseSearch: () => void;
}) {
  const t = useT();
  const settings = useStore((s) => s.config!.settings);
  const chat = useChatActions();
  const view: ChatView = useMemo(
    () => ({
      emotes: settings.chatShowEmotes,
      badges: settings.chatShowBadges,
      platform: settings.chatShowPlatform,
      source: settings.chatShowSource,
      timestamps: settings.chatShowTimestamps,
      fontSize: chatLetters(settings.chatFontSize, big),
    }),
    [
      big,
      settings.chatShowEmotes,
      settings.chatShowBadges,
      settings.chatShowPlatform,
      settings.chatShowSource,
      settings.chatShowTimestamps,
      settings.chatFontSize,
    ],
  );
  return (
    <>
      <LiveChatFeed
        searchable={searching}
        onCloseSearch={onCloseSearch}
        platformFilter={null}
        view={view}
        connected
        className="min-h-0 flex-1"
        canReply={chat.canReply}
        onReply={chat.startReply}
        mentionHandles={chat.mentionHandles}
        aria-label={t("golive.chat.title")}
      />
      <div className={cn("shrink-0", big && "p-1 [&_input]:text-[15px]")}>
        <ChatComposer
          compact
          replyTo={chat.replyTo}
          onReply={chat.setReplyTo}
          inputRef={chat.composerRef}
        />
      </div>
    </>
  );
}

function Disconnected() {
  const t = useT();
  const hasChannels = useStore((s) =>
    (s.config!.settings.chatSources ?? []).some(
      (source) => source.enabled && source.value.trim() !== "",
    ),
  );
  const requestChatConfig = useStore((s) => s.requestChatConfig);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const { connecting, connect } = useConnectChat();
  return (
    <div className="grid flex-1 place-items-center px-6 py-8 text-center">
      <div className="flex flex-col items-center">
        <span className="grid size-12 place-items-center rounded-lg bg-surface-2 text-brass">
          <Plug className="size-6" />
        </span>
        <p className="mt-3 font-display text-lg font-extrabold">
          {t(hasChannels ? "golive.chat.off.title" : "golive.chat.none.title")}
        </p>
        <p className="mt-1 max-w-56 text-pretty text-[13px] text-ink-muted">
          {t(hasChannels ? "golive.chat.off.body" : "golive.chat.none.body")}
        </p>
        <Button
          variant="primary"
          size="sm"
          className="mt-4"
          loading={connecting}
          onClick={() => {
            if (hasChannels) return void connect();
            requestChatConfig("canais");
            requestNavigate("chat");
          }}
        >
          {t(hasChannels ? "golive.chat.connect" : "golive.chat.setup")}
        </Button>
      </div>
    </div>
  );
}
