import * as RTabs from "@radix-ui/react-tabs";
import { EyeOff, TriangleAlert } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import {
  changeLook,
  dropDraft,
  putOnAir,
  useLook,
  useLookDraft,
} from "../lib/lookDraft";
import { isOn } from "../lib/overlayParts";
import { useStore } from "../lib/store";
import type { AppSettings } from "../lib/types";
import { useCompactWindow, useMediaQuery } from "../lib/useMediaQuery";
import { cn } from "../lib/utils";
import { SURFACES, type Surface } from "../overlay/look";
import type { SectionId } from "./chat/look/parts";
import { AirLine } from "./overlays/AirLine";
import { lookNotice } from "./overlays/lookNotice";
import { Panel } from "./overlays/Panel";
import { Scene } from "./overlays/Scene";
import { useOverlayPages } from "./overlays/useOverlayPages";
import { YourLook } from "./overlays/YourLook";
import { useObsWatch } from "../lib/useObsWatch";

const OverlayStudio = lazy(() => import("./chat/look/OverlayStudio"));
const ObsWizard = lazy(() =>
  import("../components/ObsWizard").then((m) => ({ default: m.ObsWizard })),
);

/** Where height is what runs out, the names go beside the picture instead of over it. */
const LOW_WINDOW =
  "(max-height: 719px), (max-height: 859px) and (min-aspect-ratio: 17/10)";

const setSettings = (patch: Partial<AppSettings>) =>
  changeLook(patch, "screen");

/** One of the overlays, or the look they share with the pause screen and the image to post. */
type Tab = Surface | "face";

export function OverlaysScreen() {
  const ready = useStore((s) => s.config !== null);
  return ready && <Overlays />;
}

function Overlays() {
  const t = useT();
  const { settings, live, waiting } = useLook();
  const slim = useCompactWindow();
  const aside = useMediaQuery(LOW_WINDOW);
  const pages = useOverlayPages(settings);
  useObsWatch();
  useEffect(() => {
    // The watch rests during a live, and by then nobody may have asked OBS yet.
    void useStore.getState().runObsCheck();
  }, []);
  const requested = useStore((s) => s.overlayFocus);
  const asked = useLookDraft((s) => s.asked);
  const [tab, choose] = useState<Tab>(asked ? "face" : (requested ?? "chat"));
  useEffect(() => {
    if (!requested) return;
    choose(requested);
    useStore.setState({ overlayFocus: null });
  }, [requested]);
  useEffect(() => {
    if (!asked) return;
    choose("face");
    useLookDraft.setState({ asked: false });
  }, [asked]);
  const [more, setMore] = useState(false);
  const [sketched, sketch] = useState<Partial<AppSettings> | null>(null);
  const [editor, setEditor] = useState<{ section?: SectionId } | null>(null);
  const [setup, setSetup] = useState(false);
  const chosen = tab === "face" ? null : tab;

  return (
    <RTabs.Root
      value={tab}
      onValueChange={(next) => choose(next as Tab)}
      orientation={aside ? "vertical" : "horizontal"}
      className={cn(
        "mx-auto flex h-full max-w-[1080px] flex-col [container-type:inline-size]",
        slim ? "gap-3 pb-4" : "gap-4 pb-6",
      )}
    >
      {/* No taller than the picture at its widest, with the names over it or beside it. */}
      <div
        className={cn(
          "flex min-h-[40%] flex-1 gap-4",
          aside ? "flex-row-reverse justify-end" : "flex-col",
          chosen &&
            (aside
              ? "max-h-[calc((100cqw-13rem)*9/16)] [container-type:size]"
              : "max-h-[calc(100cqw*9/16+3.25rem)]"),
        )}
      >
        <div
          className={cn(
            "flex shrink-0",
            aside
              ? cn("w-48 flex-col", slim ? "gap-2" : "gap-3")
              : "items-center justify-between gap-4",
          )}
        >
          <h2 className={slim ? "text-2xl" : "text-3xl"}>
            {t("overlays.title")}
          </h2>
          <RTabs.List
            aria-label={t("overlays.which")}
            className={cn(
              "flex",
              aside && "flex-col",
              // With more settings open, a small window leaves just this much for all of them.
              aside && slim ? "gap-0.5 [&>button]:h-8" : "gap-1",
            )}
          >
            {SURFACES.map((surface) => (
              <Name
                key={surface}
                surface={surface}
                off={!isOn(settings, surface)}
                troubled={
                  !!pages.info &&
                  [pages.info.outdated, pages.info.asleep].some((some) =>
                    some.includes(surface),
                  )
                }
              />
            ))}
            <span
              aria-hidden
              className={cn("bg-border", aside ? "mx-3 h-0.5" : "mx-1 w-0.5")}
            />
            <RTabs.Trigger value="face" className={NAME}>
              {t("overlays.face")}
            </RTabs.Trigger>
          </RTabs.List>
        </div>
        {chosen ? (
          // As large as the room allows, with the names right next to it.
          <div
            className={
              aside
                ? "w-[min(100cqw-13rem,177.78cqh)]"
                : "grid min-h-0 flex-1 place-items-center [container-type:size]"
            }
          >
            <div className={cn(!aside && "w-[min(100cqw,177.78cqh)]")}>
              <Scene
                settings={sketched ? { ...settings, ...sketched } : settings}
                chosen={chosen}
                onChoose={choose}
                open={pages.info !== null}
                covered={editor !== null || setup}
                waiting={waiting !== null}
              />
            </div>
          </div>
        ) : (
          <RTabs.Content
            value="face"
            tabIndex={-1}
            className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
          >
            <YourLook
              settings={settings}
              setSettings={setSettings}
              live={live}
              slim={slim}
            />
          </RTabs.Content>
        )}
      </div>
      {chosen && (
        <RTabs.Content
          value={chosen}
          tabIndex={-1}
          className="flex min-h-0 flex-col outline-none"
        >
          <Panel
            key={chosen}
            surface={chosen}
            settings={settings}
            setSettings={setSettings}
            sketch={sketch}
            pages={pages}
            waiting={waiting !== null}
            more={more}
            onMore={setMore}
            onEditor={(section) => setEditor({ section })}
            onSetup={() => setSetup(true)}
            slim={slim}
          />
        </RTabs.Content>
      )}
      {(live || waiting) && (
        <div
          className={cn(
            "flex shrink-0 items-center gap-3 rounded-lg bg-surface",
            slim ? "min-h-12 px-3 py-1" : "min-h-14 px-4 py-2",
          )}
        >
          <AirLine
            live={live}
            waiting={waiting !== null}
            onLeave={() =>
              lookNotice(t("overlays.air.left"), t("core.undo"), dropDraft())
            }
            onPut={() =>
              lookNotice(
                t(live ? "overlays.air.done" : "overlays.air.done.off"),
                t("core.undo"),
                putOnAir(),
              )
            }
          />
        </div>
      )}
      {editor && chosen && (
        <Suspense>
          <OverlayStudio
            surface={chosen}
            section={editor.section}
            onClose={() => setEditor(null)}
          />
        </Suspense>
      )}
      {setup && (
        <Suspense>
          <ObsWizard
            onClose={() => {
              setSetup(false);
              void useStore.getState().runObsCheck(true);
            }}
          />
        </Suspense>
      )}
    </RTabs.Root>
  );
}

const NAME = cn(
  "flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-bold text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink",
  "data-[state=active]:bg-surface-2 data-[state=active]:text-ink",
);

function Name({
  surface,
  off,
  troubled,
}: {
  surface: Surface;
  off: boolean;
  troubled: boolean;
}) {
  const t = useT();
  return (
    <RTabs.Trigger value={surface} className={NAME}>
      {t(`chat.overlay.block.${surface}`)}
      {troubled ? (
        <TriangleAlert
          className="size-4 text-warn"
          aria-label={t("overlays.troubled")}
        />
      ) : (
        off && (
          <EyeOff
            className="size-4 text-ink-faint"
            aria-label={t("overlays.off")}
          />
        )
      )}
    </RTabs.Trigger>
  );
}
