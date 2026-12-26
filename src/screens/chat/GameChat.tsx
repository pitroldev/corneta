import { AnimatePresence, m } from "framer-motion";
import {
  memo,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { ChatFragments } from "../../components/ChatFragments";
import type { ChatView } from "../../components/ChatFeed";
import { PlatformGlyph } from "../../components/ui";
import { ALERT_KIND_META, alertDetail } from "../../lib/alertText";
import { gameLines, type GameLine } from "../../lib/gameChat";
import { useI18n } from "../../lib/i18n";
import { subscribeVisibleChat, useChatStore } from "../../lib/store/chat";
import type { ChatPlatform } from "../../lib/types";
import { cn, readableInk } from "../../lib/utils";
import { GameNotice } from "./GameNotice";

/** More than fits in the tallest window; the oldest ones fade at the top. */
const MAX_LINES = 60;
const HINT_MS = 12000;
const NOTHING: never[] = [];
const PILL =
  "max-w-full rounded-lg bg-[#0b0805a6] px-2.5 py-1 leading-snug text-[#fcf3e3] wrap-anywhere [text-shadow:0_1px_2px_#000]";

const Line = memo(function Line({
  line,
  view,
}: {
  line: GameLine;
  view: ChatView;
}) {
  const { t, tp } = useI18n();
  if (line.kind === "alert") {
    const { alert } = line;
    const meta = ALERT_KIND_META[alert.kind];
    const detail = alertDetail(alert, { t, tp });
    return (
      <li className={cn(PILL, "border-2 border-brass")}>
        {meta.emoji} <b>{alert.user}</b> {t(meta.verbKey)}
        {detail && <b> · {detail}</b>}
        {alert.message && ` “${alert.message}”`}
      </li>
    );
  }
  const { message } = line;
  return (
    <li className={PILL}>
      {view.platform && (
        <span className="relative -top-px mr-1.5 inline-block align-middle">
          <PlatformGlyph id={message.platform} size={view.fontSize + 1} />
        </span>
      )}
      {!message.system && (
        <b
          className="mr-1.5"
          style={
            message.color
              ? { color: readableInk(message.color, false) }
              : undefined
          }
        >
          {message.author}
        </b>
      )}
      <ChatFragments fragments={message.fragments} images={view.emotes} />
    </li>
  );
});

/** Only the words, over the game. Clicks go through the window, so nothing here can be pressed. */
export function GameChat({
  show,
  view,
  platformFilter,
  upper,
  draggable,
  shortcut,
  cornerShortcut,
  emptyHint,
}: {
  show: "chat" | "alerts" | "both";
  view: ChatView;
  platformFilter: Record<ChatPlatform, boolean> | null;
  /** Messages start at the top of the window instead of ending at the bottom. */
  upper: boolean;
  draggable: boolean;
  shortcut: string;
  cornerShortcut: string;
  /** Shown while there is no message, when the window would otherwise be invisible. */
  emptyHint: string;
}) {
  const { t } = useI18n();
  const messages = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().chatMessages,
  );
  const alerts = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().alerts,
  );
  const lines = useMemo(
    () =>
      gameLines(
        show === "alerts" ? NOTHING : messages,
        show === "chat" ? NOTHING : alerts,
        platformFilter,
        MAX_LINES,
      ),
    [show, messages, alerts, platformFilter],
  );
  const [hint, setHint] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 p-2">
      <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden [container-type:size]">
        {/* The fade stays at the top of the window, so it only reaches a list that fills it. */}
        <ul
          aria-label={t("chat.popout.windowTitle")}
          style={{ fontSize: view.fontSize }}
          className={cn(
            "flex shrink-0 flex-col items-start gap-1 [mask:linear-gradient(transparent,black_4rem)_bottom/100%_100cqh_no-repeat]",
            upper && "mb-auto",
          )}
        >
          {lines.length === 0 && <li className={PILL}>{emptyHint}</li>}
          {lines.map((line) => (
            <Line key={line.id} line={line} view={view} />
          ))}
        </ul>
      </div>
      {/* The messages glide into the room it leaves: a jump would pull the eyes off the game. */}
      <AnimatePresence>
        {hint && (
          <m.div
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={cn(
              "shrink-0 animate-[modal-in_180ms_ease-out] overflow-hidden",
              upper && "order-first",
            )}
          >
            <GameNotice
              shortcut={shortcut}
              cornerShortcut={cornerShortcut}
              draggable={draggable}
              fontSize={view.fontSize}
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
