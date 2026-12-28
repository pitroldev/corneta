import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "../../../components/ui";
import { CENTERED } from "../../../lib/export/framing";
import { useT, type MessageKey } from "../../../lib/i18n";
import type { Reframe } from "../../../lib/types";
import { cn } from "../../../lib/utils";
import { FrameWindows } from "./FrameWindows";
import { FramingBar } from "./FramingBar";
import { UprightPreview } from "./UprightPreview";
import type { CutVideo, CutVideoState } from "./useCutVideo";
import type { Framings } from "./useFramings";

const SECOND = 1_000;

const STATE: Record<Exclude<CutVideoState, "ready">, MessageKey> = {
  loading: "replay.loading",
  preparing: "replay.prepare.running",
  missing: "replay.missing",
  failed: "replay.mediaError",
  unsupported: "cut.unsupported",
};

/** The picture of the cut; upright, with what goes in over it and how it comes out beside it. */
export function CutStage({
  id,
  video,
  framings,
  upright,
  disabled = false,
  at,
  onToggle,
  onFind,
  className,
}: {
  id: string;
  video: CutVideo;
  framings: Framings;
  upright: boolean;
  disabled?: boolean;
  /** The instant on the screen while nothing plays. */
  at: number;
  /** Plays the cut, or stops it. */
  onToggle: () => void;
  onFind: () => void;
  className?: string;
}) {
  const t = useT();
  const { ref, url, events, state, slow, size, clock } = video;
  const aspect = size.width / size.height;
  const framing = framings.decided(id) ?? CENTERED;
  const { own } = framings.known(id);
  const arrange = (next: Reframe) => framings.arrange(id, next);
  return (
    <div className={cn("flex min-h-0 gap-4 [container-type:size]", className)}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-lg bg-night [container-type:size]">
          <div
            className="relative"
            style={{
              width: `min(100cqw, calc(100cqh * ${aspect}))`,
              aspectRatio: aspect,
            }}
          >
            {/* eslint-disable-next-line jsx-a11y/media-has-caption -- A recording of the live; its chat is in the report. */}
            <video
              ref={ref}
              src={url}
              tabIndex={0}
              aria-label={t("cut.video")}
              preload="auto"
              playsInline
              className="size-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brass"
              onClick={() => state === "ready" && onToggle()}
              onKeyDown={(event) => {
                if (event.ctrlKey || event.altKey || event.metaKey) return;
                const step = {
                  ArrowLeft: -SECOND,
                  ArrowRight: SECOND,
                  ",": -SECOND / 30,
                  ".": SECOND / 30,
                }[event.key];
                if (event.key === " ") {
                  if (state === "ready") onToggle();
                } else if (step) {
                  const from = clock.getSnapshot() ?? at;
                  video.show(from + step * (event.shiftKey ? 5 : 1), true);
                } else return;
                event.preventDefault();
                event.stopPropagation();
              }}
              {...events}
            />
            {upright && state !== "missing" && (
              <FrameWindows
                framing={framing}
                aspect={aspect}
                hint={!own}
                disabled={disabled}
                onFraming={arrange}
              />
            )}
          </div>
          {state !== "ready" ? (
            <Pill center spin={state === "loading" || state === "preparing"}>
              {t(state === "loading" && slow ? "replay.slow" : STATE[state])}
              {(state === "missing" ||
                state === "failed" ||
                (state === "loading" && slow)) && (
                <PillButton onClick={() => void video.retry()}>
                  {t("replay.retry")}
                </PillButton>
              )}
            </Pill>
          ) : (
            upright && <CameraNews id={id} framings={framings} />
          )}
        </div>
        {upright && (
          <FramingBar
            framing={framing}
            disabled={disabled}
            onFraming={arrange}
            onFind={onFind}
            onRestore={own && (() => framings.restore(id))}
          />
        )}
      </div>
      {upright && (
        <UprightPreview
          video={video}
          framing={framing}
          className="h-full w-[calc(100cqh*9/16)] shrink-0"
        />
      )}
    </div>
  );
}

/** How the search for the camera is going, and what to do when it finds none. */
function CameraNews({ id, framings }: { id: string; framings: Framings }) {
  const t = useT();
  const { own, found, missed } = framings.known(id);
  if (framings.searching === id)
    return (
      <Pill spin>
        {t("cut.camera.searching")}
        <PillButton onClick={() => framings.giveUp(id)}>
          {t("cut.camera.stop")}
        </PillButton>
      </Pill>
    );
  if (own) return null;
  if (missed === "failed") return <Pill>{t("cut.camera.failed")}</Pill>;
  if (found === null) return <Pill>{t("cut.camera.none")}</Pill>;
  return null;
}

/** A line over the picture, out of the way of what is dragged on it. */
function Pill({
  center = false,
  spin = false,
  children,
}: {
  center?: boolean;
  spin?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        "absolute z-20 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-md bg-night/85 px-3 py-1.5 text-[13px] font-semibold text-ink",
        center ? "place-self-center" : "top-2 left-1/2 w-max -translate-x-1/2",
      )}
    >
      {spin && (
        <LoaderCircle
          className="size-4 shrink-0 animate-spin text-brass motion-reduce:animate-none"
          aria-hidden
        />
      )}
      {children}
    </div>
  );
}

function PillButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="sm"
      variant="ghost"
      className="-my-1 -mr-2 shrink-0 text-brass hover:bg-transparent hover:text-brass-strong"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
