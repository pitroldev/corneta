import * as RTabs from "@radix-ui/react-tabs";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { EmptyState } from "../components/ui";
import type { GameChatState } from "../lib/api/types";
import { useT, type MessageKey } from "../lib/i18n";
import {
  findSettings,
  settingLines,
  TOPIC_NAMES,
  type SettingLine,
} from "../lib/settingsLines";
import type { SettingsTopic } from "../lib/settingsTopics";
import { useStore } from "../lib/store";
import { useGameChat } from "../lib/useGameChat";
import { useObsWatch } from "../lib/useObsWatch";
import { SearchField, SearchResults } from "./settings/SettingsSearch";
import { SettingsIndex } from "./settings/SettingsIndex";
import { useLanding } from "./settings/useLanding";
import { DataTopic } from "./settings/topics/DataTopic";
import { DesktopTopic } from "./settings/topics/DesktopTopic";
import { LanguageTopic } from "./settings/topics/LanguageTopic";
import { ObsTopic } from "./settings/topics/ObsTopic";
import { PhoneTopic } from "./settings/topics/PhoneTopic";
import { ProtectionsTopic } from "./settings/topics/ProtectionsTopic";
import { RecordingTopic } from "./settings/topics/RecordingTopic";
import { ShortcutsTopic } from "./settings/topics/ShortcutsTopic";

interface TopicProps {
  gameChat: GameChatState;
  /** Its folded part starts open, for a search that lands there. */
  unfolded: boolean;
}

const TOPICS: Record<SettingsTopic, (props: TopicProps) => ReactNode> = {
  recording: () => <RecordingTopic />,
  protections: () => <ProtectionsTopic />,
  obs: ({ unfolded }) => <ObsTopic unfolded={unfolded} />,
  shortcuts: ({ gameChat }) => <ShortcutsTopic gameChat={gameChat.available} />,
  phone: () => <PhoneTopic />,
  desktop: ({ gameChat }) => <DesktopTopic x11={gameChat.x11} />,
  language: () => <LanguageTopic />,
  data: ({ unfolded }) => <DataTopic unfolded={unfolded} />,
};

/** Said beside the title: on a line of its own, the topic would no longer fit the screen. */
const NOTES: Partial<Record<SettingsTopic, MessageKey>> = {
  protections: "protections.note",
};

export function SettingsScreen() {
  const t = useT();
  const ready = useStore((s) => s.config !== null);
  return ready ? (
    <Settings />
  ) : (
    <div className="mx-auto max-w-3xl">
      <EmptyState title={t("settings.loading.title")}>
        {t("settings.loading.body")}
      </EmptyState>
    </div>
  );
}

const PANEL = "min-h-[420px] rounded-lg bg-surface px-6 py-5 outline-none";

function Settings() {
  const t = useT();
  const requested = useStore((s) => s.settingsTopic);
  const openSettingsTopic = useStore((s) => s.openSettingsTopic);
  const [topic, setTopic] = useState<SettingsTopic>(requested ?? "recording");
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<SettingLine | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLUListElement>(null);
  const gameChat = useGameChat();
  useObsWatch();

  const open = useCallback((next: SettingsTopic, folded = false) => {
    setTopic(next);
    setUnfolded(folded);
    setQuery("");
  }, []);
  useEffect(() => {
    if (!requested) return;
    open(requested);
    openSettingsTopic(null);
  }, [requested, open, openSettingsTopic]);

  const found = query.trim()
    ? findSettings(
        query,
        settingLines({
          gameChat: gameChat.available,
          x11: gameChat.x11 !== null,
        }),
        t,
      )
    : null;
  const searching = found !== null;
  const goTo = (line: SettingLine) => {
    open(line.topic, line.folded);
    setTarget(line);
  };
  useLanding(
    target,
    useCallback(() => setTarget(null), []),
  );
  useLayoutEffect(() => {
    document.getElementById("screen-scroll")?.scrollTo(0, 0);
  }, [topic, searching]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center gap-4">
        <h2 className="flex-1 text-3xl">{t("settings.header.title")}</h2>
        <SearchField
          ref={field}
          query={query}
          onQuery={setQuery}
          found={found}
          onOpen={goTo}
          results={results}
        />
      </div>
      <RTabs.Root
        // During a search no topic is open, and walking the index must not end it.
        value={searching ? "" : topic}
        onValueChange={(next) => open(next as SettingsTopic)}
        orientation="vertical"
        activationMode={searching ? "manual" : "automatic"}
        className="mt-6 grid grid-cols-[212px_minmax(0,1fr)] items-start gap-6"
      >
        <SettingsIndex
          picked={searching ? null : topic}
          found={found && new Set(found.map((line) => line.topic))}
        />
        {found && (
          <section aria-label={t("settings.search")} className={PANEL}>
            <SearchResults
              ref={results}
              query={query}
              found={found}
              onOpen={goTo}
              onBack={() => field.current?.focus()}
            />
          </section>
        )}
        {/* Only the open one: WebKit lists closed panels to a screen reader, as empty groups. */}
        {!searching && (
          <RTabs.Content
            key={topic}
            value={topic}
            tabIndex={-1}
            className={PANEL}
          >
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <h3 className="text-2xl">{t(TOPIC_NAMES[topic])}</h3>
              {NOTES[topic] && (
                <p className="text-xs text-ink-faint">{t(NOTES[topic])}</p>
              )}
            </div>
            {TOPICS[topic]({ gameChat, unfolded })}
          </RTabs.Content>
        )}
      </RTabs.Root>
    </div>
  );
}
