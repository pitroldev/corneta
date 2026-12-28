import { Check, ChevronDown, Copy, Loader2, Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Popup, type PopupTrigger } from "../../components/Popup";
import { Button, CopyField } from "../../components/ui";
import { useObsFix } from "../../components/useObsFix";
import { api, type OverlayInfo } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { addressOf, obsStep } from "../../lib/overlayParts";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { useEncoder } from "../../lib/useEncoder";
import { useObsNeed } from "../../lib/useObsNeed";
import { errMsg } from "../../lib/utils";
import type { Surface } from "../../overlay/look";
import type { OverlayPages } from "./useOverlayPages";

/** Whether OBS answers Corneta. The last answer stays while it is asked again. */
function useReachable(): boolean {
  const obs = useStore((s) => s.obs);
  const known = useRef(false);
  if (obs !== null && obs !== "loading") known.current = obs.reachable;
  return known.current;
}

/** What OBS calls the overlay. The alerts were the first, and keep the name they came with. */
const SOURCES = {
  chat: "chat.overlay.source.chat",
  highlight: "chat.overlay.source.highlight",
  counter: "chat.overlay.source.counter",
} as const;

/** Turns an overlay on and puts it in the scene that is open in OBS, even if another scene has it. */
function usePut(surface: Surface, pages: OverlayPages, added: string) {
  const t = useT();
  const [putting, setPutting] = useState(false);
  const put = async () => {
    setPutting(true);
    try {
      const info = await pages.turn(surface, true);
      // The screen already says why they did not open.
      if (!info) return;
      await api.overlayObsAddSource(
        addressOf(info, surface),
        surface === "alerts" ? undefined : t(SOURCES[surface]),
      );
      pages.sent(surface);
      toast.success(added);
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setPutting(false);
    }
  };
  return { putting, put: () => void put() };
}

/** The one thing to do for an overlay to reach OBS, or the news that it already did. */
export function ObsAction({
  surface,
  pages,
  onSetup,
}: {
  surface: Surface;
  pages: OverlayPages;
  onSetup: () => void;
}) {
  const t = useT();
  const { app, name: appName } = useEncoder();
  const need = useObsNeed();
  const reachable = useReachable();
  const fix = useObsFix(need, onSetup);
  const name = t(`chat.overlay.block.${surface}`);
  const { putting, put } = usePut(
    surface,
    pages,
    t("overlays.obs.added", { name, app: appName }),
  );
  const step = obsStep({
    app,
    need,
    reachable,
    there: pages.inObs(surface),
    settling: pages.settling || pages.busy,
  });

  // Nothing gets to OBS without the pages, and the screen offers to open them again.
  if (pages.failed) return null;
  if (step === "there")
    return (
      <span
        role="status"
        className="inline-flex h-10 shrink-0 items-center gap-2 px-3 text-sm font-bold text-ok"
      >
        <Check className="size-4" strokeWidth={3} aria-hidden />
        {t("overlays.obs.there", { app: appName })}
      </span>
    );
  if (step === "wait" && !putting)
    return (
      <span
        role="status"
        className="inline-flex h-10 shrink-0 items-center gap-2 px-3 text-sm font-semibold text-ink-muted"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t("overlays.obs.looking", { app: appName })}
      </span>
    );
  if (step === "byHand")
    return (
      <ByHand
        surface={surface}
        info={pages.info}
        trigger={({ onClick, ...props }, open) => (
          <Button
            {...props}
            onClick={() => {
              // The address only works while the overlay is on.
              if (!open) void pages.turn(surface, true);
              onClick();
            }}
          >
            {t("overlays.obs.put", { app: appName })}
            <ChevronDown className="size-4 text-ink-faint" aria-hidden />
          </Button>
        )}
      />
    );
  if (step === "fix" && fix.action)
    return (
      <>
        <span className="min-w-0 truncate text-sm font-semibold text-ink-muted">
          {fix.title}
        </span>
        <Button
          title={t("overlays.obs.first", { app: appName })}
          loading={fix.busy}
          onClick={fix.action.run}
        >
          {fix.action.label}
        </Button>
      </>
    );
  return (
    <Button variant="primary" loading={putting} onClick={put}>
      {!putting && <Plus className="size-4" aria-hidden />}
      {t("overlays.obs.put", { app: appName })}
    </Button>
  );
}

/** An overlay only shows in the scenes that have it, so one already in OBS may still be wanted in another. */
export function PutInScene({
  surface,
  pages,
}: {
  surface: Surface;
  pages: OverlayPages;
}) {
  const t = useT();
  const { app } = useEncoder();
  const reachable = useReachable();
  const name = t(`chat.overlay.block.${surface}`);
  const { putting, put } = usePut(
    surface,
    pages,
    t("overlays.obs.scene.added", { name }),
  );
  if (app !== "obs" || !reachable || !pages.inObs(surface)) return null;
  return (
    <Button size="sm" variant="ghost" loading={putting} onClick={put}>
      {!putting && <Plus className="size-4" aria-hidden />}
      {t("overlays.obs.scene")}
    </Button>
  );
}

/** The address of an overlay and where it goes, for a program Corneta cannot reach. */
export function ByHand({
  surface,
  info,
  trigger,
}: {
  surface: Surface;
  info: OverlayInfo | null;
  trigger: (props: PopupTrigger, open: boolean) => ReactNode;
}) {
  const t = useT();
  const { name: app } = useEncoder();
  return (
    <Popup label={t("overlays.byHand")} trigger={trigger} className="w-[27rem]">
      <ol className="flex flex-col gap-3">
        {(["source", "address", "size"] as const).map((step, i) => (
          <li key={step} className="flex gap-2.5">
            <span className="font-display text-base font-extrabold leading-5 text-brass-text">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 text-pretty">
              {t(`overlays.byHand.${step}`, { app })}
              {step === "address" &&
                (info ? (
                  <CopyField
                    mono
                    className="mt-2"
                    value={addressOf(info, surface)}
                  />
                ) : (
                  <p className="mt-2 flex items-center gap-2 text-ink-muted">
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {t("overlays.opening")}
                  </p>
                ))}
            </div>
          </li>
        ))}
      </ol>
    </Popup>
  );
}

/** The same address, for whoever wants to put it somewhere by themselves. */
export function CopyAddress({
  surface,
  info,
}: {
  surface: Surface;
  info: OverlayInfo | null;
}) {
  const t = useT();
  return (
    <ByHand
      surface={surface}
      info={info}
      trigger={(props) => (
        <Button
          {...props}
          size="sm"
          variant="ghost"
          disabled={!info}
          title={info ? undefined : t("overlays.byHand.off")}
        >
          <Copy className="size-4" aria-hidden />
          {t("overlays.byHand")}
        </Button>
      )}
    />
  );
}
