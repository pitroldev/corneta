import { Check, ChevronDown, Loader2, Plus } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useT } from "../lib/i18n";
import { obsStep } from "../lib/overlayParts";
import { useStore } from "../lib/store";
import { useEncoder } from "../lib/useEncoder";
import { useObsNeed } from "../lib/useObsNeed";
import { Popup, type PopupTrigger } from "./Popup";
import { Button, CopyField } from "./ui";
import { useObsFix } from "./useObsFix";

/** Whether OBS answers Corneta. The last answer stays while it is asked again. */
function useReachable(): boolean {
  const obs = useStore((s) => s.obs);
  const known = useRef(false);
  if (obs !== null && obs !== "loading") known.current = obs.reachable;
  return known.current;
}

interface Putting {
  /** OBS has the page. */
  there: boolean;
  putting: boolean;
  onPut: () => void;
}

/** The one thing to do for a page of Corneta to reach OBS, or the news that it already did. */
export function PutInObs({
  there,
  settling = false,
  putting,
  address,
  size,
  onPut,
  onByHand,
  onSetup,
}: Putting & {
  /** The page just opened, and OBS may still be coming back to it. */
  settling?: boolean;
  /** Null until the page opens. */
  address: string | null;
  size?: "sm";
  /** The address is about to be used. */
  onByHand?: () => void;
  onSetup: () => void;
}) {
  const t = useT();
  const { app, name } = useEncoder();
  const need = useObsNeed();
  const reachable = useReachable();
  const fix = useObsFix(need, onSetup);
  const step = obsStep({ app, need, reachable, there, settling });

  if (step === "there")
    return (
      <span
        role="status"
        className="inline-flex h-10 shrink-0 items-center gap-2 px-3 text-sm font-bold text-ok"
      >
        <Check className="size-4" strokeWidth={3} aria-hidden />
        {t("overlays.obs.there", { app: name })}
      </span>
    );
  if (step === "wait" && !putting)
    return (
      <span
        role="status"
        className="inline-flex h-10 shrink-0 items-center gap-2 px-3 text-sm font-semibold text-ink-muted"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        {t("overlays.obs.looking", { app: name })}
      </span>
    );
  if (step === "byHand")
    return (
      <ByHand
        address={address}
        trigger={({ onClick, ...props }, open) => (
          <Button
            {...props}
            size={size}
            onClick={() => {
              if (!open) onByHand?.();
              onClick();
            }}
          >
            {t("overlays.obs.put", { app: name })}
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
          title={t("overlays.obs.first", { app: name })}
          size={size}
          loading={fix.busy}
          onClick={fix.action.run}
        >
          {fix.action.label}
        </Button>
      </>
    );
  return (
    <Button variant="primary" size={size} loading={putting} onClick={onPut}>
      {!putting && <Plus className="size-4" aria-hidden />}
      {t("overlays.obs.put", { app: name })}
    </Button>
  );
}

/** A page only shows in the scenes that have it, so one already in OBS may still be wanted in another. */
export function PutInScene({ there, putting, onPut }: Putting) {
  const t = useT();
  const { app } = useEncoder();
  const reachable = useReachable();
  if (app !== "obs" || !reachable || !there) return null;
  return (
    <Button size="sm" variant="ghost" loading={putting} onClick={onPut}>
      {!putting && <Plus className="size-4" aria-hidden />}
      {t("overlays.obs.scene")}
    </Button>
  );
}

/** The address of a page and where it goes, for a program Corneta cannot reach. */
export function ByHand({
  address,
  trigger,
}: {
  address: string | null;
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
                (address ? (
                  <CopyField mono className="mt-2" value={address} />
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
