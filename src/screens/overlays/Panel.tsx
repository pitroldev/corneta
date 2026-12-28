import { ChevronDown, CircleAlert, Maximize2, RefreshCw } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { NoticeLine } from "../../components/NoticeLine";
import { Button, Hint, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { addressOf, isOn } from "../../lib/overlayParts";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { AppSettings } from "../../lib/types";
import { useCounters } from "../../lib/useCounters";
import { cn, errMsg } from "../../lib/utils";
import { codedWhole } from "../../overlay/code/edit";
import type { Surface } from "../../overlay/look";
import type { SectionId } from "../chat/look/parts";
import { ChannelColor } from "./ChannelColor";
import { NewCounter, QuickCounter } from "./Counters";
import { More } from "./More";
import { CopyAddress, ObsAction } from "./ObsAction";
import { StyleRow } from "./StyleRow";
import type { OverlayPages } from "./useOverlayPages";

/** The chosen overlay: on or off, in OBS or not, and how it looks. */
export function Panel({
  surface,
  settings,
  setSettings,
  sketch,
  pages,
  waiting,
  more,
  onMore,
  onEditor,
  onSetup,
  slim,
}: {
  surface: Surface;
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  sketch: (patch: Partial<AppSettings> | null) => void;
  pages: OverlayPages;
  /** OBS still has the look from before. */
  waiting: boolean;
  more: boolean;
  onMore: (open: boolean) => void;
  onEditor: (section?: SectionId) => void;
  onSetup: () => void;
  slim: boolean;
}) {
  const t = useT();
  const counters = useCounters();
  const shown = counters.filter(({ shown }) => shown);
  const body = useId();
  const moreButton = useId();
  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (e.target instanceof HTMLInputElement) return;
      onMore(false);
      document.getElementById(moreButton)?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [more, moreButton, onMore]);
  const name = t(`chat.overlay.block.${surface}`);
  const counting = surface === "counter";
  const nothingToCount = counting && !settings.counters.length;
  const coded = codedWhole(settings.overlayCode, surface);
  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-col rounded-lg bg-surface",
        slim ? "gap-3 p-3" : "gap-3.5 p-4",
      )}
    >
      <div className="flex shrink-0 items-center gap-3">
        <h3 className="truncate text-xl">{name}</h3>
        <Toggle
          checked={isOn(settings, surface)}
          onChange={(on) => void pages.turn(surface, on)}
          label={t("overlays.toggle", { name })}
        />
        {counting && !more && <QuickCounter counters={shown} />}
        <span className="flex-1" />
        <Button onClick={() => onEditor()}>
          <Maximize2 className="size-4" aria-hidden />
          {t("overlays.editor")}
        </Button>
        <ObsAction surface={surface} pages={pages} onSetup={onSetup} />
      </div>
      <Trouble surface={surface} pages={pages} />
      <div
        id={body}
        tabIndex={-1}
        className={cn(
          "outline-none!",
          // Focus rings and the scrollbar take the room around it.
          more && "min-h-0 overflow-y-auto [scrollbar-gutter:stable]",
          more && (slim ? "-mx-3 pl-3 pr-0.5" : "-mx-4 pl-4 pr-1.5"),
        )}
      >
        {more ? (
          <More
            surface={surface}
            settings={settings}
            setSettings={setSettings}
            sketch={sketch}
            pages={pages}
            waiting={waiting}
            onEditor={() => onEditor()}
          />
        ) : nothingToCount ? (
          <div className="flex min-h-[84px] flex-col justify-center gap-3">
            <p className="text-sm font-bold">{t("counter.title.empty")}</p>
            <NewCounter settings={settings} setSettings={setSettings} />
          </div>
        ) : coded ? (
          <div className="flex min-h-[84px] items-center justify-between gap-4">
            <p className="text-sm text-ink-muted">{t("overlays.coded")}</p>
            <Button size="sm" onClick={() => onEditor("code")}>
              {t("overlays.coded.open")}
            </Button>
          </div>
        ) : (
          <StyleRow
            surface={surface}
            settings={settings}
            setSettings={setSettings}
            onAll={() => onEditor("styles")}
          />
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <ChannelColor
          surface={surface}
          settings={settings}
          setSettings={setSettings}
          sketch={sketch}
        />
        <Button
          id={moreButton}
          variant="ghost"
          size="sm"
          aria-expanded={more}
          aria-controls={body}
          onClick={() => {
            onMore(!more);
            // What opened comes before this button.
            if (!more) document.getElementById(body)?.focus();
          }}
        >
          {t("overlays.more")}
          <ChevronDown
            className={cn(
              "size-4 transition-transform",
              // It opens over the picture.
              !more && "rotate-180",
            )}
            aria-hidden
          />
        </Button>
      </div>
    </div>
  );
}

/** The one thing that keeps an overlay from showing up as it is here, and the way out. */
function Trouble({
  surface,
  pages,
}: {
  surface: Surface;
  pages: OverlayPages;
}) {
  const t = useT();
  const live = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const [updating, setUpdating] = useState(false);
  const [byHand, setByHand] = useState(false);
  const { info, failed } = pages;
  if (failed)
    return (
      <NoticeLine
        tone="bad"
        icon={CircleAlert}
        title={t("overlays.failed")}
        actions={
          <>
            <Hint text={failed.why} />
            <Button size="sm" variant="primary" onClick={failed.retry}>
              {t("golive.error.retry")}
            </Button>
          </>
        }
      >
        {t("overlays.failed.body")}
      </NoticeLine>
    );
  if (info?.outdated.includes(surface)) {
    const update = async () => {
      setUpdating(true);
      try {
        if (await api.overlayObsUpdateSource(addressOf(info, surface))) {
          toast.success(t("overlays.obs.updated"));
          return;
        }
        // Another program may have it, or an OBS that Corneta is not linked to.
        toast.error(t("chat.overlay.updated.none"));
      } catch (error) {
        toast.error(errMsg(error));
      } finally {
        setUpdating(false);
      }
      setByHand(true);
    };
    return (
      <NoticeLine
        tone="warn"
        icon={RefreshCw}
        title={t("overlays.outdated")}
        actions={
          <>
            {byHand && <CopyAddress surface={surface} info={info} />}
            <Button
              size="sm"
              variant="primary"
              loading={updating}
              onClick={() => void update()}
            >
              {t("overlays.obs.update")}
            </Button>
          </>
        }
      >
        {t("overlays.outdated.body")}
      </NoticeLine>
    );
  }
  if (info?.asleep.includes(surface))
    return (
      <NoticeLine
        tone="warn"
        icon={RefreshCw}
        title={t(live ? "overlays.asleep.live" : "overlays.asleep")}
      >
        {t("overlays.asleep.body")}
      </NoticeLine>
    );
  return null;
}
