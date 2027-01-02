"use client";

import {
  Camera,
  Flashlight,
  FlashlightOff,
  Moon,
  RotateCwSquare,
  SwitchCamera,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { BrandMark } from "@/app/_components/brand-mark";
import { cn } from "@/app/_components/ui";
import type { CameraCopy } from "@/lib/camera/copy";
import { AT_FIRST, createPhone, type PhoneState } from "@/lib/camera/phone";
import type { Picture } from "@/lib/camera/view";

interface Screen {
  copy: CameraCopy;
  phone: ReturnType<typeof createPhone>;
  state: PhoneState;
}

export function PhoneCamera({ copy }: { copy: CameraCopy }) {
  const [phone] = useState(createPhone);
  const state = useSyncExternalStore(
    phone.subscribe,
    phone.now,
    () => AT_FIRST,
  );
  useEffect(() => phone.begin(), [phone]);
  return state.stage === "on" ? (
    <On copy={copy} phone={phone} state={state} />
  ) : (
    <Off copy={copy} phone={phone} stage={state.stage} />
  );
}

function Off({
  copy,
  phone,
  stage,
}: Pick<Screen, "copy" | "phone"> & {
  stage: Exclude<PhoneState["stage"], "on">;
}) {
  return (
    <main className="flex min-h-dvh flex-col gap-10 pt-[max(1.25rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))]">
      <BrandMark onInk />
      <div className="my-auto flex max-w-xl flex-col items-start gap-6 text-lg leading-snug text-balance">
        {stage !== "opening" && <Ask copy={copy} phone={phone} stage={stage} />}
      </div>
    </main>
  );
}

// A phone lying down is wide and very short, and its button has to fit too.
const HEADING =
  "font-display text-[clamp(1.9rem,min(9.8vw,11vh),4.25rem)] leading-[0.95] font-extrabold tracking-[-0.03em]";

/** What is missing for this phone to become a camera. */
function Ask({
  copy,
  phone,
  stage,
}: Pick<Screen, "copy" | "phone"> & {
  stage: Exclude<PhoneState["stage"], "on" | "opening">;
}) {
  const start = (label: string) => (
    <BigButton onClick={phone.start}>{label}</BigButton>
  );
  if (stage === "ready" || stage === "asking")
    return (
      <>
        <h1 className={HEADING}>
          {copy.heading[0]}{" "}
          <span className="inline-block bg-brass px-[0.14em] pt-[0.12em] pb-[0.02em] text-ink">
            {copy.heading[1]}
          </span>
        </h1>
        {stage === "ready" ? (
          start(copy.start)
        ) : (
          <p role="status" className="flex min-h-[62px] items-center">
            {copy.asking}
          </p>
        )}
        <p className="text-muted">{copy.privacy}</p>
      </>
    );
  const body =
    stage === "blocked"
      ? /iPhone|iPad/.test(navigator.userAgent)
        ? copy.blocked.iphone
        : copy.blocked.other
      : copy[stage].body;
  return (
    <>
      <h1 className={HEADING}>{copy[stage].title}</h1>
      <p>{body}</p>
      {stage === "replaced"
        ? start(copy.takeOver)
        : stage !== "unlinked" && stage !== "unsupported" && start(copy.retry)}
    </>
  );
}

function BigButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[62px] items-center justify-center gap-3 bg-tomato px-6 text-[1.2rem] leading-none font-[850] tracking-[-0.01em] text-ink active:bg-brass max-[480px]:w-full"
    >
      <Camera className="size-6" aria-hidden />
      {children}
    </button>
  );
}

function On({ copy, phone, state }: Screen) {
  const [dimmed, setDimmed] = useState(false);
  const { lens, lost, picture, switching } = state;
  return (
    <main className="fixed inset-0 flex touch-manipulation flex-col select-none landscape:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        <Preview picture={picture!} mirrored={lens?.facing === "user"} />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-3 pl-[max(0.75rem,env(safe-area-inset-left))]">
          <Status copy={copy} state={state} />
          <button
            type="button"
            aria-label={copy.stop}
            onClick={phone.stop}
            className="grid size-11 shrink-0 place-items-center bg-ink active:bg-ink-raised"
          >
            <X className="size-6" aria-hidden />
          </button>
        </div>
        {lost && <Lost copy={copy.lost[lost]} />}
      </div>
      <div className="flex pb-[env(safe-area-inset-bottom)] landscape:box-content landscape:w-24 landscape:flex-col landscape:pr-[env(safe-area-inset-right)] landscape:pb-0">
        <Control
          icon={SwitchCamera}
          label={copy.flip}
          disabled={switching}
          onClick={() => void phone.flip()}
        />
        {lens?.light != null && (
          <Control
            icon={lens.light ? Flashlight : FlashlightOff}
            label={copy.light}
            pressed={lens.light}
            onClick={phone.light}
          />
        )}
        {lens && lens.zooms.length > 1 && (
          <Control
            figure={`${lens.zoom}×`}
            label={copy.zoom}
            onClick={phone.zoom}
          />
        )}
        <Control icon={RotateCwSquare} label={copy.turn} onClick={phone.turn} />
        <Control icon={Moon} label={copy.dim} onClick={() => setDimmed(true)} />
      </div>
      {dimmed && (
        <button
          type="button"
          onClick={() => setDimmed(false)}
          className="fixed inset-0 z-10 bg-black p-8 text-lg text-muted outline-none"
        >
          <span className="animate-[fade-away_1s_3s_forwards]">
            {copy.dimmed}
          </span>
        </button>
      )}
    </main>
  );
}

/** What goes to the computer. Looking at oneself is easier in a mirror, and only this screen has it. */
function Preview({
  picture: { track, turn },
  mirrored,
}: {
  picture: Picture;
  mirrored: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    video.current!.srcObject = new MediaStream([track]);
  }, [track]);
  const [width, height] =
    turn % 180 ? ["100cqh", "100cqw"] : ["100cqw", "100cqh"];
  return (
    <div className="absolute inset-0 overflow-hidden [container-type:size]">
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        className="absolute top-1/2 left-1/2 max-w-none object-contain"
        style={{
          width,
          height,
          transform: `translate(-50%, -50%) scaleX(${mirrored ? -1 : 1}) rotate(${turn}deg)`,
        }}
      />
    </div>
  );
}

function Status({
  copy,
  state: { computer, reach },
}: Pick<Screen, "copy" | "state">) {
  const live = reach === "there";
  const [look, text] = live
    ? ["bg-ink text-cream", copy.live]
    : computer !== "connected"
      ? ["bg-brass text-ink", copy.calling]
      : reach === "going"
        ? ["bg-brass text-ink", copy.going]
        : ["bg-cream text-ink", copy.connected];
  return (
    <p
      role="status"
      className={cn(
        "flex min-h-11 items-center gap-2.5 px-3.5 py-2 leading-tight font-semibold",
        look,
      )}
    >
      {live && <span aria-hidden className="size-2.5 rounded-full bg-tomato" />}
      {text}
    </p>
  );
}

function Lost({
  copy: { title, checks },
}: {
  copy: CameraCopy["lost"]["obs"];
}) {
  return (
    <div
      role="alert"
      className="absolute inset-x-3 bottom-3 max-w-md bg-cream p-4 text-ink"
    >
      <h2 className="font-display text-xl leading-none font-extrabold">
        {title}
      </h2>
      <ul className="mt-2.5 grid gap-1.5 leading-snug">
        {checks.map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
    </div>
  );
}

function Control({
  icon: Icon,
  figure,
  label,
  pressed,
  disabled,
  onClick,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
} & (
  | { icon: LucideIcon; figure?: undefined }
  | { icon?: undefined; figure: string }
)) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex min-h-[72px] flex-1 flex-col items-center justify-center gap-1.5 text-[13px] leading-none font-semibold active:bg-ink-raised disabled:opacity-50 landscape:min-h-0",
        pressed && "bg-brass text-ink active:bg-brass",
      )}
    >
      <span className="grid h-6 place-items-center font-display text-xl font-extrabold">
        {Icon ? <Icon className="size-6" aria-hidden /> : figure}
      </span>
      {label}
    </button>
  );
}
