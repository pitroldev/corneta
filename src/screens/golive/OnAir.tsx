import { useEffect, useState } from "react";
import { Eye, MapPin, Pause, Pencil, Play, Send, Square } from "lucide-react";
import { useLiveQuick } from "../../components/useLiveQuick";
import { Button, Input } from "../../components/ui";
import {
  audienceTooltip,
  audienceTotal,
  showAudience,
} from "../../lib/audience";
import { armDeckOffer } from "../../lib/deckOffer";
import { useI18n, useT } from "../../lib/i18n";
import {
  titleReach,
  useLiveInfo,
  useTitleReach,
  useWaitingInfo,
  waitingInfo,
} from "../../lib/liveInfo";
import type { ObsNeed } from "../../lib/obsNeed";
import { shortcutLabel } from "../../lib/shortcuts";
import { useStore } from "../../lib/store";
import { useConfirm } from "../../lib/useConfirm";
import { cn } from "../../lib/utils";
import { accountProvider } from "../../platforms";
import { Bar } from "./Bar";
import { endLive } from "./endLive";
import { GameField, InfoTroubles, useSendInfo } from "./InfoFields";
import { LiveCounters } from "./LiveCounters";
import { LiveRows } from "./LiveRows";
import { Machine } from "./Machine";
import { LiveNotices } from "./Notices";
import { SideChat } from "./SideChat";

/** The live at a glance: how each platform goes, the chat, and the three things to do about it. */
export function OnAir({
  need,
  slim,
  onSetup,
}: {
  need: ObsNeed;
  slim: boolean;
  onSetup: () => void;
}) {
  useEffect(armDeckOffer, []);
  return (
    <div
      className={cn(
        "mx-auto flex h-full max-w-[1400px] flex-col",
        slim ? "gap-3 pb-4" : "gap-4 pb-6",
      )}
    >
      <Headline slim={slim} />
      <InfoTroubles className="shrink-0" />
      <LiveNotices need={need} onSetup={onSetup} />
      <div
        className={cn(
          "grid min-h-0 flex-1",
          slim
            ? "grid-cols-[minmax(0,1fr)_340px] gap-3"
            : "grid-cols-[minmax(0,1fr)_minmax(324px,30%)] gap-4",
        )}
      >
        <div
          className={cn(
            "flex min-h-0 flex-col overflow-y-auto overflow-x-hidden",
            slim ? "gap-2.5" : "gap-3",
          )}
        >
          <LiveRows slim={slim} />
          <span className="mt-auto" />
          <LiveCounters />
          <Machine slim={slim} />
        </div>
        <SideChat />
      </div>
      <LiveActions slim={slim} />
    </div>
  );
}

function Headline({ slim }: { slim: boolean }) {
  const { t, fmt } = useI18n();
  const { streamTitle, streamCategory } = useStore((s) => s.config!.settings);
  const viewers = useStore((s) => s.viewers);
  const accounts = useTitleReach();
  const waiting = useWaitingInfo();
  const busy = useLiveInfo((s) => s.busy);
  const send = useSendInfo();
  const [editing, setEditing] = useState(false);
  if (editing)
    return <EditInfo slim={slim} onClose={() => setEditing(false)} />;
  const untitled =
    accounts.all.length > 0 ? "golive.info.untitled" : "golive.header.title";
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-3",
        slim ? "min-h-9" : "min-h-12",
      )}
    >
      {/* The slim menu has no room for the total. */}
      {slim && showAudience(viewers) && (
        <span
          title={audienceTooltip(viewers.items, { t, fmt })}
          className="flex items-center gap-1.5 font-display text-lg font-extrabold tabular-nums"
        >
          <Eye className="size-4 text-ink-faint" aria-hidden />
          {audienceTotal(viewers, fmt)}
          <span className="sr-only">{t("golive.viewers.label")}</span>
        </span>
      )}
      <div className={cn("min-w-0", slim && "flex items-baseline gap-2.5")}>
        <h2
          title={streamTitle}
          className={cn(
            "truncate leading-tight",
            slim ? "text-lg" : "text-[22px]",
            !streamTitle && accounts.all.length > 0 && "text-ink-faint",
          )}
        >
          {streamTitle || t(untitled)}
        </h2>
        {streamCategory && (
          <p className="shrink-0 truncate text-[13px] text-ink-muted">
            {streamCategory}
          </p>
        )}
      </div>
      {accounts.now.length > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Pencil className="size-4" /> {t("golive.info.change")}
        </Button>
      )}
      {waiting.length > 0 && (
        <Button
          variant="primary"
          size="sm"
          loading={busy}
          onClick={() => void send(waiting)}
        >
          {!busy && <Send className="size-4" />} {t("golive.info.sendNow")}
        </Button>
      )}
    </div>
  );
}

function EditInfo({ slim, onClose }: { slim: boolean; onClose: () => void }) {
  const t = useT();
  const { streamTitle, streamCategory } = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const accounts = useTitleReach();
  const send = useSendInfo();
  const [title, setTitle] = useState(streamTitle);
  const [game, setGame] = useState(streamCategory);
  const games = accounts.now.some(
    (id) => accountProvider(id)!.streamInfo.games,
  );
  const submit = () => {
    setSettings({ streamTitle: title.trim(), streamCategory: game.trim() });
    onClose();
    const now = useStore.getState();
    const changed = waitingInfo(now, useLiveInfo.getState());
    // Asking for the same title again puts it back where the platform changed it.
    void send(changed.length > 0 ? changed : titleReach(now).now);
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape works from any of its fields, next to a button that does the same.
    <form
      className={cn(
        "flex shrink-0 items-center gap-2",
        slim ? "min-h-9" : "min-h-12",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <Input
        // eslint-disable-next-line jsx-a11y/no-autofocus -- The streamer has just asked to type here.
        autoFocus
        spellCheck
        className="flex-1"
        aria-label={t("golive.info.title")}
        placeholder={t("golive.info.title.empty")}
        value={title}
        maxLength={140}
        onChange={(event) => setTitle(event.target.value)}
      />
      {games && (
        <GameField
          className="w-[28%] min-w-44"
          value={game}
          onChange={setGame}
          onPick={setGame}
          onEnter={submit}
        />
      )}
      <Button type="submit" variant="primary" className="h-11">
        <Send className="size-4" /> {t("golive.info.send")}
      </Button>
      <Button type="button" variant="ghost" onClick={onClose}>
        {t("golive.cancel")}
      </Button>
    </form>
  );
}

function LiveActions({ slim }: { slim: boolean }) {
  const t = useT();
  const quick = useLiveQuick();
  const stopping = useStore((s) => s.stopping);
  const shortcut = useStore((s) => s.config!.settings.markMomentShortcut);
  // A pause between the clicks keeps an accidental double-click from ending the live.
  const sure = useConfirm(3000, { minDelayMs: 400 });
  const size = slim ? "h-10" : "h-11 px-5";
  return (
    <Bar live slim={slim}>
      <Button
        variant={quick.paused ? "primary" : "subtle"}
        className={cn(size, quick.locked && "cursor-not-allowed opacity-60")}
        aria-disabled={quick.locked}
        title={quick.pauseTitle}
        onClick={(event) => void quick.togglePause(event)}
      >
        {quick.paused ? (
          <Play className="size-4" />
        ) : (
          <Pause className="size-4" />
        )}
        {t(quick.paused ? "golive.brb.back" : "golive.brb.now")}
      </Button>
      <Button
        variant="subtle"
        className={size}
        disabled={quick.marking}
        title={
          shortcut
            ? t("golive.marker.titleShortcut", {
                shortcut: shortcutLabel(shortcut),
              })
            : t("golive.marker.title")
        }
        onClick={() => void quick.mark()}
      >
        <MapPin className="size-4" /> {t("golive.marker.button")}
      </Button>
      <span className="flex-1" />
      <Button
        variant="danger"
        className={cn(
          slim ? "h-10" : "h-11",
          sure.armed && "bg-bad text-night hover:bg-bad",
        )}
        loading={stopping}
        onClick={() => {
          if (sure.confirm()) void endLive(t);
        }}
      >
        <Square className="size-4" />
        {t(sure.armed ? "golive.stop.confirm" : "golive.stop")}
      </Button>
    </Bar>
  );
}
