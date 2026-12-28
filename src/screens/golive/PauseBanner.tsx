import type { RefAttributes } from "react";
import { Eye, ImageIcon, Loader2, Mic, MicOff } from "lucide-react";
import { BackButton } from "../../components/BackButton";
import { PauseClock } from "../../components/PauseClock";
import { namesOf, usePause } from "../../components/pauseSession";
import {
  audienceTooltip,
  audienceTotal,
  showAudience,
} from "../../lib/audience";
import { useI18n, useT } from "../../lib/i18n";
import { pausePhase, pauseReach, type PausePhase } from "../../lib/livePause";
import { useStore } from "../../lib/store";
import { cn } from "../../lib/utils";
import { PausePicture } from "../overlays/PausePicture";

/** Stands where the title was while the streamer is away. */
export function PauseBanner({
  slim,
  big,
  back,
}: {
  slim: boolean;
  big: boolean;
  back: RefAttributes<HTMLButtonElement>;
}) {
  const { t, fmt } = useI18n();
  const phase = usePause(pausePhase);
  const mic = useStore((s) => pauseReach(s.snapshot.targets, phase).mic);
  const viewers = useStore((s) => s.viewers);
  const away = mic !== "none" && mic !== "wait" && mic !== null;
  return (
    <section
      aria-label={t("golive.pause.title")}
      data-on-brass
      className={cn(
        "flex shrink-0 items-center rounded-xl bg-brass text-brass-ink pop-brass",
        slim ? "gap-4 p-3 pr-4" : big ? "gap-8 p-5" : "gap-6 p-4.5 pr-7",
      )}
    >
      <figure className={cn("shrink-0", slim ? "w-32" : big ? "w-56" : "w-52")}>
        <Screen dim={!away} />
        <figcaption
          className={cn(
            "mt-1 text-center text-xs font-bold",
            slim && "sr-only",
            !away && "invisible",
          )}
        >
          {t("golive.pause.sees")}
        </figcaption>
      </figure>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "flex items-center gap-3 font-display font-bold",
            slim ? "text-base/5" : big ? "text-xl/6" : "text-lg/6",
          )}
        >
          <span role="status">
            {t(
              phase === "entering"
                ? "golive.pause.entering"
                : phase === "returning"
                  ? "golive.pause.returning"
                  : mic === "none"
                    ? "golive.pause.notOn"
                    : "golive.pause.title",
            )}
          </span>
          {/* The slim menu has no room for the total. */}
          {slim && showAudience(viewers) && (
            <span
              title={audienceTooltip(viewers.items, { t, fmt })}
              className="flex items-center gap-1 tabular-nums"
            >
              <Eye className="size-4" aria-hidden />
              {audienceTotal(viewers, fmt)}
              <span className="sr-only">{t("golive.viewers.label")}</span>
            </span>
          )}
        </p>
        <PauseClock
          className={cn(
            "block",
            slim
              ? "mt-1 text-[42px]/9"
              : big
                ? "mt-2 text-[80px]/17"
                : "mt-1.5 text-[64px]/14",
          )}
          long={slim || big ? undefined : "text-[52px]/14"}
        />
        <Microphone phase={phase} slim={slim} />
      </div>
      <BackButton
        icon={slim ? "size-5" : big ? "size-9" : "size-6"}
        className={cn(
          "font-extrabold",
          slim
            ? "h-14 gap-2.5 rounded-md px-5 text-xl"
            : big
              ? "w-[clamp(16rem,30%,30rem)] gap-4 self-stretch rounded-lg text-[40px]"
              : "h-[76px] gap-3 rounded-lg px-7 text-2xl",
        )}
        {...back}
      />
    </section>
  );
}

function Microphone({ phase, slim }: { phase: PausePhase; slim: boolean }) {
  const t = useT();
  const mic = useStore((s) => pauseReach(s.snapshot.targets, phase).mic);
  const names = useStore((s) => {
    const { open, waiting } = pauseReach(s.snapshot.targets, phase);
    return namesOf([...open, ...waiting], t);
  });
  if (mic === null) return null;
  const Icon = mic === "none" ? Mic : mic === "wait" ? Loader2 : MicOff;
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-pretty text-sm font-bold leading-tight",
        slim ? "mt-1.5" : "mt-2.5",
      )}
    >
      <Icon
        className={cn(
          "mt-px size-4 shrink-0",
          mic === "wait" && "animate-spin",
        )}
        strokeWidth={2.4}
        aria-hidden
      />
      {t(`golive.pause.mic.${mic}`, { names })}
    </p>
  );
}

/** The very screen of this live: the default one, a picture or the first moment of a video. */
function Screen({ dim }: { dim: boolean }) {
  const t = useT();
  const screen = usePause((s) => s.screen);
  const drawn = usePause((s) => s.drawn);
  return (
    <div
      className={cn(
        "relative grid aspect-video place-items-center overflow-hidden rounded-md bg-night transition-opacity",
        dim && "opacity-40",
      )}
    >
      {screen ? (
        <>
          {/* The one of a vertical live leaves room on its sides. */}
          <img
            src={screen}
            alt=""
            className="absolute inset-0 size-full object-cover blur-xs brightness-40"
          />
          <img
            src={screen}
            alt={t("settings.brb.slate.preview.alt")}
            className="absolute inset-0 size-full object-contain"
          />
        </>
      ) : drawn === undefined ? (
        <ImageIcon className="size-8 text-ink-faint" aria-hidden />
      ) : (
        <PausePicture look={drawn} />
      )}
    </div>
  );
}
