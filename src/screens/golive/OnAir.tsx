import { useEffect, useState } from "react";
import { Eye, MapPin, Pause, Pencil, Send, Square } from "lucide-react";
import { KeyTip } from "../../components/KeyTip";
import { usePause } from "../../components/pauseSession";
import { useHandOver } from "../../components/useHandOver";
import { useLiveQuick } from "../../components/useLiveQuick";
import { Button } from "../../components/ui";
import {
  audienceTooltip,
  audienceTotal,
  showAudience,
} from "../../lib/audience";
import { isComposing } from "../../lib/composing";
import { armDeckOffer } from "../../lib/deckOffer";
import { useI18n, useT } from "../../lib/i18n";
import { useKeyTips } from "../../lib/keyTips";
import {
  titleReach,
  useLiveInfo,
  useTitleReach,
  useWaitingInfo,
  waitingInfo,
} from "../../lib/liveInfo";
import { useBigWindow } from "../../lib/liveLayout";
import { pausePhase } from "../../lib/livePause";
import type { ObsNeed } from "../../lib/obsNeed";
import { shortcutLabel } from "../../lib/shortcuts";
import { useStore } from "../../lib/store";
import { useConfirm } from "../../lib/useConfirm";
import { cn } from "../../lib/utils";
import { accountProvider } from "../../platforms";
import { AlertsPanel, OnlyBig, QuestionsColumn } from "./BigPanels";
import { Bar } from "./Bar";
import { endLive } from "./endLive";
import { GameField, InfoTroubles, useSendInfo } from "./InfoFields";
import { LiveCounters } from "./LiveCounters";
import { LiveRows } from "./LiveRows";
import { Machine } from "./Machine";
import { LiveNotices } from "./Notices";
import { PauseBanner } from "./PauseBanner";
import { SideChat } from "./SideChat";
import { TitleField } from "./TitleField";

/**
 * The live at a glance: how each platform goes, the chat, and the three things to do about it. A
 * big window also keeps the alerts and the questions in sight. What stays when the window changes
 * keeps its place in the tree, so a message half written, a search and the focus live through it.
 */
export function OnAir({
  need,
  slim,
  onSetup,
}: {
  need: ObsNeed;
  slim: boolean;
  onSetup: () => void;
}) {
  const big = useBigWindow();
  const paused = usePause((s) => pausePhase(s) !== "off");
  const [editing, setEditing] = useState(false);
  const pauseButton = useHandOver();
  useEffect(armDeckOffer, []);
  return (
    <div
      className={cn(
        "mx-auto flex h-full flex-col",
        slim
          ? "gap-3 pb-4"
          : big
            ? "max-w-[2000px] gap-5 pb-6"
            : "max-w-[1400px] gap-4 pb-6",
      )}
    >
      {paused && <PauseBanner slim={slim} big={big} back={pauseButton} />}
      {editing ? (
        <EditInfo slim={slim} onClose={() => setEditing(false)} />
      ) : (
        <Headline
          slim={slim}
          big={big}
          paused={paused}
          onEdit={() => setEditing(true)}
        />
      )}
      <InfoTroubles className="shrink-0" />
      <LiveNotices need={need} onSetup={onSetup} />
      <div
        className={cn(
          "grid min-h-0 flex-1",
          slim
            ? "grid-cols-[minmax(0,1fr)_340px] gap-3"
            : big
              ? // The sides give up their width before the chat does.
                "grid-cols-[clamp(348px,calc((100%-710px)/2),520px)_minmax(0,1fr)_clamp(320px,calc((100%-726px)/2),500px)] grid-rows-[fit-content(65%)_minmax(0,1fr)_auto_auto] gap-x-5"
              : "grid-cols-[minmax(0,1fr)_minmax(324px,30%)] gap-4",
        )}
      >
        <div
          className={cn(
            big
              ? "contents"
              : "flex min-h-0 flex-col overflow-y-auto overflow-x-hidden",
            !big && (slim ? "gap-2.5" : "gap-3"),
          )}
        >
          <LiveRows slim={slim} big={big} />
          <OnlyBig big={big}>
            <AlertsPanel />
          </OnlyBig>
          <LiveCounters big={big} />
          <Machine slim={slim} big={big} />
        </div>
        <SideChat big={big} />
        <OnlyBig big={big}>
          <QuestionsColumn />
        </OnlyBig>
      </div>
      <LiveActions
        slim={slim}
        big={big}
        paused={paused}
        pauseButton={pauseButton}
        onEdit={editing ? undefined : () => setEditing(true)}
      />
    </div>
  );
}

function Headline({
  slim,
  big,
  paused,
  onEdit,
}: {
  slim: boolean;
  big: boolean;
  paused: boolean;
  onEdit: () => void;
}) {
  const { t, fmt } = useI18n();
  const { streamTitle, streamCategory } = useStore((s) => s.config!.settings);
  const viewers = useStore((s) => s.viewers);
  const accounts = useTitleReach();
  const waiting = useWaitingInfo();
  const busy = useLiveInfo((s) => s.busy);
  const send = useSendInfo();
  // The pause has the top of the screen, except for a title that did not get anywhere yet.
  if (paused && waiting.length === 0) return null;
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
      {slim && !paused && showAudience(viewers) && (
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
            slim ? "text-lg" : big ? "text-[26px]" : "text-[22px]",
            !streamTitle && accounts.all.length > 0 && "text-ink-faint",
          )}
        >
          {streamTitle || t(untitled)}
        </h2>
        {streamCategory && (
          <p
            className={cn(
              "shrink-0 truncate text-ink-muted",
              big ? "text-sm" : "text-[13px]",
            )}
          >
            {streamCategory}
          </p>
        )}
      </div>
      {accounts.now.length > 0 && !paused && (
        <Button variant="ghost" size="sm" onClick={onEdit}>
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
        if (event.key === "Escape" && !isComposing(event.nativeEvent))
          onClose();
      }}
    >
      <TitleField
        // eslint-disable-next-line jsx-a11y/no-autofocus -- The streamer has just asked to type here.
        autoFocus
        className="flex-1"
        value={title}
        game={game}
        onChange={setTitle}
        onPick={(used) => {
          setTitle(used.title);
          if (games && used.game) setGame(used.game);
        }}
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

function LiveActions({
  slim,
  big,
  paused,
  pauseButton,
  onEdit,
}: {
  slim: boolean;
  big: boolean;
  paused: boolean;
  pauseButton: ReturnType<typeof useHandOver>;
  /** Absent while the title is being changed. */
  onEdit?: () => void;
}) {
  const t = useT();
  const quick = useLiveQuick();
  const stopping = useStore((s) => s.stopping);
  const shortcut = useStore((s) => s.config!.settings.markMomentShortcut);
  const byDesktop = useKeyTips((s) => s.byDesktop);
  const canRename = useTitleReach().now.length > 0;
  // A pause between the clicks keeps an accidental double-click from ending the live.
  const sure = useConfirm(3000, { minDelayMs: 400 });
  const size = slim ? "h-10" : big ? "h-12 px-6 text-base" : "h-11 px-5";
  const icon = big ? "size-[18px]" : "size-4";
  return (
    <Bar live slim={slim}>
      {!paused && (
        <Button
          variant="subtle"
          className={cn(
            "relative",
            size,
            "aria-disabled:cursor-not-allowed aria-disabled:opacity-60",
          )}
          title={quick.pauseTitle}
          {...quick.pauseButton}
          {...pauseButton}
        >
          <Pause className={icon} /> {t("golive.brb.now")}
          <KeyTip of="brbShortcut" />
        </Button>
      )}
      <Button
        variant="subtle"
        className={cn("relative", size)}
        disabled={quick.marking}
        title={
          shortcut && !byDesktop
            ? t("golive.marker.titleShortcut", {
                shortcut: shortcutLabel(shortcut),
              })
            : t("golive.marker.title")
        }
        onClick={(event) => void quick.mark(event)}
      >
        <MapPin className={icon} /> {t("golive.marker.button")}
        <KeyTip of="markMomentShortcut" />
      </Button>
      {paused && canRename && onEdit && (
        <Button variant="ghost" className={size} onClick={onEdit}>
          <Pencil className={icon} /> {t("golive.pause.rename")}
        </Button>
      )}
      <span className="flex-1" />
      <Button
        variant="danger"
        className={cn(
          "relative",
          slim ? "h-10" : big ? "h-12 px-6 text-base" : "h-11",
          sure.armed && "bg-bad text-night hover:bg-bad",
        )}
        loading={stopping}
        onClick={() => {
          if (sure.confirm()) void endLive(t);
        }}
      >
        <Square className={icon} />
        {t(sure.armed ? "golive.stop.confirm" : "golive.stop")}
        <KeyTip of="liveShortcut" />
      </Button>
    </Bar>
  );
}
