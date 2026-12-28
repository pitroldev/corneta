import { RefreshCw } from "lucide-react";
import { Tooltip } from "../../components/Tooltip";
import { PlatformGlyph } from "../../components/ui";
import type { PlatformChat } from "../../lib/chatPlatforms";
import { useI18n } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { chatProvider } from "../../platforms";
import { statusDot, statusExplain, statusLabel } from "./constants";
import type { ChatPlatforms } from "./useChatPlatforms";

/**
 * One button per platform: how many are watching, and whether this window shows its chat. As the
 * bar around it, a `group/bar`, runs out of room, it drops the names, the wait for a chat to
 * arrive, the labels, the numbers and then the space between the buttons.
 */
export function PlatformButtons({
  chat: { platforms, filter, toggle },
  audience,
  compact = false,
  connecting,
  onReconnect,
}: {
  chat: ChatPlatforms;
  /** Whether viewer counts show. */
  audience: boolean;
  compact?: boolean;
  connecting: boolean;
  onReconnect: () => void;
}) {
  return platforms.map((platform) => (
    <PlatformButton
      key={platform.id}
      platform={platform}
      on={!filter || filter[platform.id]}
      onToggle={platforms.length > 1 ? () => toggle(platform.id) : undefined}
      audience={audience}
      compact={compact}
      connecting={connecting}
      onReconnect={onReconnect}
    />
  ));
}

function PlatformButton({
  platform: { id, state, viewers },
  on,
  onToggle,
  audience,
  compact,
  connecting,
  onReconnect,
}: {
  platform: PlatformChat;
  on: boolean;
  /** Absent for the only platform, which has nothing to be hidden from. */
  onToggle?: () => void;
  audience: boolean;
  compact: boolean;
  connecting: boolean;
  onReconnect: () => void;
}) {
  const { t, fmt } = useI18n();
  const name = chatProvider(id)?.name ?? id;
  const failed = state === "error";
  const waits = state === "connecting" || state === "waiting";
  const count = !waits && !failed && audience ? viewers : null;
  const hint = [
    onToggle &&
      t(on ? "chat.platform.hide" : "chat.platform.show", { platform: name }),
    state && state !== "connected" && statusExplain(t, id, state),
  ].filter(Boolean);
  const face = (
    <>
      <PlatformGlyph id={id} size={compact ? 18 : 20} />
      {!compact && (
        <span className="group-data-[fit~=1]/bar:hidden">{name}</span>
      )}
      {waits && (
        <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-faint">
          <span
            className={cn("size-2 rounded-full", statusDot(state))}
            aria-hidden
          />
          {!compact && (
            <span className="group-data-[fit~=2]/bar:hidden">
              {statusLabel(t, state)}
            </span>
          )}
        </span>
      )}
      {count !== null && (
        <span className="font-display tabular-nums text-ink-muted group-data-[fit~=4]/bar:hidden">
          {fmt.num(count)}
        </span>
      )}
    </>
  );
  const shape = cn(
    "inline-flex shrink-0 items-center font-bold transition",
    compact ? "h-8 gap-1.5 px-2 text-[13px]" : "h-9 gap-2 px-2.5 text-sm",
    failed ? "rounded-l-md" : "rounded-md",
    on
      ? "bg-surface-3 text-ink"
      : "text-ink-faint opacity-60 hover:opacity-100",
  );
  const label = [
    name,
    waits && statusLabel(t, state),
    count !== null && t("chat.viewers.count", { n: fmt.num(count) }),
  ]
    .filter(Boolean)
    .join(", ");
  const button = onToggle ? (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onToggle}
      className={shape}
    >
      {face}
    </button>
  ) : (
    <span role="img" aria-label={label} className={shape}>
      {face}
    </span>
  );
  return (
    <span className="flex shrink-0">
      {hint.length > 0 ? (
        <Tooltip
          content={hint.map((line) => (
            <span key={line as string} className="block">
              {line}
            </span>
          ))}
        >
          {button}
        </Tooltip>
      ) : (
        button
      )}
      {failed && (
        <Tooltip content={statusExplain(t, id, state)}>
          <button
            type="button"
            disabled={connecting}
            aria-label={`${t("chat.action.reconnect")}: ${name}`}
            onClick={onReconnect}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-r-md bg-bad/15 px-2 text-xs font-bold text-bad hover:bg-bad/25",
              compact ? "h-8" : "h-9",
            )}
          >
            {!compact && (
              <span className="group-data-[fit~=3]/bar:hidden">
                {t("chat.action.reconnect")}
              </span>
            )}
            <RefreshCw
              className={cn("size-3.5", connecting && "animate-spin")}
              aria-hidden
            />
          </button>
        </Tooltip>
      )}
    </span>
  );
}
