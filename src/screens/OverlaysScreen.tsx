import * as RTabs from "@radix-ui/react-tabs";
import { EyeOff, TriangleAlert } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import { isOn } from "../lib/overlayParts";
import { useStore } from "../lib/store";
import type { AppSettings } from "../lib/types";
import { useCompactWindow, useMediaQuery } from "../lib/useMediaQuery";
import { cn } from "../lib/utils";
import { SURFACES, type Surface } from "../overlay/look";
import type { SectionId } from "./chat/look/parts";
import { Panel } from "./overlays/Panel";
import { Scene } from "./overlays/Scene";
import { useOverlayPages } from "./overlays/useOverlayPages";
import { useObsWatch } from "../lib/useObsWatch";

const OverlayStudio = lazy(() => import("./chat/look/OverlayStudio"));
const ObsWizard = lazy(() =>
  import("../components/ObsWizard").then((m) => ({ default: m.ObsWizard })),
);

/** Where height is what runs out, the names go beside the picture instead of over it. */
const LOW_WINDOW =
  "(max-height: 719px), (max-height: 859px) and (min-aspect-ratio: 17/10)";

export function OverlaysScreen() {
  const settings = useStore((s) => s.config?.settings);
  return settings && <Overlays settings={settings} />;
}

function Overlays({ settings }: { settings: AppSettings }) {
  const t = useT();
  const setSettings = useStore((s) => s.setSettings);
  const slim = useCompactWindow();
  const aside = useMediaQuery(LOW_WINDOW);
  const pages = useOverlayPages(settings);
  useObsWatch();
  useEffect(() => {
    // The watch rests during a live, and by then nobody may have asked OBS yet.
    void useStore.getState().runObsCheck();
  }, []);
  const requested = useStore((s) => s.overlayFocus);
  const [chosen, choose] = useState<Surface>(requested ?? "chat");
  useEffect(() => {
    if (!requested) return;
    choose(requested);
    useStore.setState({ overlayFocus: null });
  }, [requested]);
  const [more, setMore] = useState(false);
  const [sketched, sketch] = useState<Partial<AppSettings> | null>(null);
  const [editor, setEditor] = useState<{ section?: SectionId } | null>(null);
  const [setup, setSetup] = useState(false);

  return (
    <RTabs.Root
      value={chosen}
      onValueChange={(next) => choose(next as Surface)}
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
          aside
            ? "max-h-[calc((100cqw-13rem)*9/16)] flex-row-reverse justify-end [container-type:size]"
            : "max-h-[calc(100cqw*9/16+3.25rem)] flex-col",
        )}
      >
        <div
          className={cn(
            "flex shrink-0",
            aside
              ? "w-48 flex-col gap-3"
              : "items-center justify-between gap-4",
          )}
        >
          <h2 className={slim ? "text-2xl" : "text-3xl"}>
            {t("overlays.title")}
          </h2>
          <RTabs.List
            aria-label={t("overlays.which")}
            className={cn("flex gap-1", aside && "flex-col")}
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
          </RTabs.List>
        </div>
        {/* As large as the room allows, with the names right next to it. */}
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
            />
          </div>
        </div>
      </div>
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
          more={more}
          onMore={setMore}
          onEditor={(section) => setEditor({ section })}
          onSetup={() => setSetup(true)}
          slim={slim}
        />
      </RTabs.Content>
      {editor && (
        <Suspense>
          <OverlayStudio
            settings={settings}
            setSettings={setSettings}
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
    <RTabs.Trigger
      value={surface}
      className={cn(
        "flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-bold text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink",
        "data-[state=active]:bg-surface-2 data-[state=active]:text-ink",
      )}
    >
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
