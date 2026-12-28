import { useState, type ReactNode } from "react";
import { BarChart2, ChevronDown, Pin } from "lucide-react";
import { ChatFragments } from "../../components/ChatFragments";
import { PlatformGlyph } from "../../components/ui";
import { pollResult } from "../../lib/chatPoll";
import { useI18n, useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { chatSideKey } from "../../lib/store/types";
import type {
  ChatMessage,
  ChatModes,
  ChatPlatform,
  ChatPoll,
} from "../../lib/types";
import { cn } from "../../lib/utils";

/** Pinned messages and running polls of the visible sources, one line each above the feed. */
export function PinnedAndPolls({
  platformFilter,
  images,
}: {
  platformFilter: Record<ChatPlatform, boolean> | null;
  images: boolean;
}) {
  const side = useStore((s) => s.chatSide);
  const shown = Object.values(side).filter(
    ({ platform }) =>
      !platformFilter || platformFilter[platform as ChatPlatform],
  );
  if (!shown.some(({ pin, poll }) => pin || poll)) return null;
  return (
    <div className="max-h-3/5 shrink-0 divide-y divide-border-soft overflow-y-auto border-b border-border-soft bg-surface-2/60 text-[13px] text-ink-muted">
      {shown.map(
        ({ platform, source, pin }) =>
          pin && (
            <PinnedLine
              key={chatSideKey(platform, source)}
              pin={pin}
              images={images}
            />
          ),
      )}
      {shown.map(
        ({ platform, source, poll }) =>
          poll && (
            <PollLine
              key={chatSideKey(platform, source)}
              platform={platform as ChatPlatform}
              poll={poll}
            />
          ),
      )}
    </div>
  );
}

/** One line that opens to the rest of what it says. */
function OpenLine({
  icon: Icon,
  platform,
  label,
  about,
  action,
  summary,
  children,
}: {
  icon: typeof Pin;
  platform: ChatPlatform;
  label: string;
  /** What only the open line says next to its label. */
  about?: string;
  /** What a click on the closed line shows, in words where there is room for them. */
  action: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="group flex h-9 w-full items-center gap-2 px-3 text-left hover:bg-surface-2"
      >
        <Icon className="size-4 shrink-0 text-brass" aria-hidden />
        <PlatformGlyph id={platform} size={15} />
        {open ? (
          <span className="min-w-0 flex-1 truncate">
            <b className="text-ink">{label}</b>
            {about && ` · ${about}`}
          </span>
        ) : (
          <>
            <span className="sr-only">{label}</span>
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              {summary}
            </span>
          </>
        )}
        <span className="flex shrink-0 items-center gap-1 font-bold group-hover:text-ink">
          <span className="sr-only @min-[28rem]/feed:not-sr-only">
            {open ? t("chat.side.close") : action}
          </span>
          <ChevronDown
            className={cn("size-4 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </span>
      </button>
      {open && (
        <div data-selectable className="px-3 pt-0.5 pb-3 wrap-anywhere">
          {children}
        </div>
      )}
    </div>
  );
}

function PinnedLine({ pin, images }: { pin: ChatMessage; images: boolean }) {
  const t = useT();
  const author = <b className="text-ink">{pin.author}</b>;
  // A link inside the button that opens the line could not be followed.
  const plain = pin.fragments.map((part) =>
    part.kind === "link" ? { ...part, kind: "text" as const } : part,
  );
  return (
    <OpenLine
      icon={Pin}
      platform={pin.platform}
      label={t("chat.pin.label")}
      about={pin.note}
      action={t("chat.pin.open")}
      summary={
        <span className="truncate [&_img]:h-[1.4em]">
          {author} <ChatFragments fragments={plain} images={images} />
        </span>
      }
    >
      {author} <ChatFragments fragments={pin.fragments} images={images} />
    </OpenLine>
  );
}

function PollLine({
  platform,
  poll,
}: {
  platform: ChatPlatform;
  poll: ChatPoll;
}) {
  const { t, tp } = useI18n();
  const { total, shares, leader } = pollResult(poll);
  const front = leader !== null && {
    option: poll.options[leader].label,
    pct: shares[leader],
  };
  return (
    <OpenLine
      icon={BarChart2}
      platform={platform}
      label={t(
        poll.kind === "prediction" ? "chat.poll.prediction" : "chat.poll.poll",
      )}
      about={[
        total > 0 && tp("chat.poll.votes", total),
        poll.ended && t("chat.poll.ended"),
      ]
        .filter(Boolean)
        .join(" · ")}
      action={t("chat.poll.open")}
      summary={
        <>
          <b className="min-w-0 truncate text-ink">{poll.question}</b>
          <span className="max-w-[60%] shrink-0 truncate">
            {front ? (
              <>
                <span className="@min-[28rem]/feed:hidden">
                  {front.option} {front.pct}%
                </span>
                <span className="hidden @min-[28rem]/feed:inline">
                  {t(poll.ended ? "chat.poll.won" : "chat.poll.leading", front)}
                </span>
              </>
            ) : (
              t(shares.some(Boolean) ? "chat.poll.tied" : "chat.poll.noVotes")
            )}
          </span>
        </>
      }
    >
      <b className="text-ink">{poll.question}</b>
      <ul className="mt-2 flex flex-col gap-1.5">
        {poll.options.map((option, i) => (
          <li
            key={i}
            className="relative flex min-h-6 items-center justify-between gap-2 overflow-hidden rounded-sm bg-surface-3 px-2 text-xs"
          >
            <span
              className="absolute inset-y-0 left-0 bg-info/35"
              style={{ width: `${shares[i]}%` }}
              aria-hidden
            />
            <span
              className={cn(
                "relative min-w-0 text-ink",
                i === leader && "font-bold",
              )}
            >
              {option.label}
            </span>
            <span className="relative shrink-0 tabular-nums text-ink-muted">
              {shares[i]}%
            </span>
          </li>
        ))}
      </ul>
    </OpenLine>
  );
}

/** The restrictions a source reports, as small chips. */
export function ModeChips({ modes }: { modes?: ChatModes }) {
  const t = useT();
  if (!modes) return null;
  const chips: string[] = [];
  if (modes.emoteOnly) chips.push(t("chat.modes.emoteOnly"));
  if (modes.subsOnly) chips.push(t("chat.modes.subsOnly"));
  if (modes.membersOnly) chips.push(t("chat.modes.membersOnly"));
  if (modes.uniqueChat) chips.push(t("chat.modes.uniqueChat"));
  if (modes.slow && modes.slow > 0)
    chips.push(t("chat.modes.slow", { n: modes.slow }));
  if (modes.followersOnly != null && modes.followersOnly >= 0)
    chips.push(
      modes.followersOnly > 0
        ? t("chat.modes.followersOnlyFor", { n: modes.followersOnly })
        : t("chat.modes.followersOnly"),
    );
  return chips.map((chip) => (
    <span
      key={chip}
      className="rounded-sm bg-surface-3 px-1.5 text-xs font-semibold leading-5 text-ink-muted"
    >
      {chip}
    </span>
  ));
}
