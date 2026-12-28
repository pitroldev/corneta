import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { runWhenIdle } from "../lib/idle";
import { useI18n, type I18n, type MessageKey } from "../lib/i18n";
import {
  MODES,
  compareQuality,
  type Comparison,
  type Heft,
  type Note,
  type QualitySource,
} from "../lib/quality";
import { useStore } from "../lib/store";
import type { EncodingMode } from "../lib/types";
import type { Counted } from "../lib/readiness";
import { useCounted } from "../lib/useReadiness";
import { useSource } from "../lib/useSource";
import { cn } from "../lib/utils";

const TITLES: Record<EncodingMode, MessageKey> = {
  passthrough: "encoding.mode.passthrough.title",
  hybrid: "encoding.mode.hybrid.title",
  "per-platform": "encoding.mode.perPlatform.title",
};

export const modeTitleKey = (mode: EncodingMode): MessageKey =>
  TITLES[mode] ?? TITLES.hybrid;

/** Long enough for a change to reach the settings file, which is where the engine reads it. */
const SAVED_MS = 400;

/** What each mode gives and costs right now. It reads OBS and this PC again while it is on screen. */
export function useQuality(): Counted & {
  source: QualitySource;
  comparison: Comparison | null;
  /** False until OBS and this PC answered for the first time. */
  ready: boolean;
} {
  const { config, left, planned } = useCounted();
  const source = useSource();
  const uploadMbps = useStore((s) => s.uploadMbps);
  const encoders = useStore((s) => s.encoders);
  const encodersError = useStore((s) => s.encodersError);
  const refreshEncoders = useStore((s) => s.refreshEncoders);
  const refreshObsStream = useStore((s) => s.refreshObsStream);
  const knownStream = useStore((s) => s.obsStream !== null);
  const [answered, setAnswered] = useState(false);
  // Smart decides again for a destination that goes back to automatic.
  const byHand = config?.targets
    .map((target) => `${target.id} ${target.encoding.hybridOverride}`)
    .join();

  useEffect(() => {
    if (encoders.length === 0) return runWhenIdle(() => void refreshEncoders());
  }, [encoders.length, refreshEncoders]);

  const first = useRef(true);
  useEffect(() => {
    const read = () => void refreshObsStream().then(() => setAnswered(true));
    const timer = setTimeout(read, first.current ? 0 : SAVED_MS);
    first.current = false;
    window.addEventListener("focus", read);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", read);
    };
  }, [byHand, refreshObsStream]);

  const comparison = useMemo(() => {
    const sessions = encoders.flatMap((e) =>
      e.available && e.kind !== "software" ? (e.maxSessions ?? []) : [],
    );
    return config
      ? compareQuality(config, source, {
          uploadMbps,
          maxSessions: sessions.length ? Math.max(...sessions) : null,
        })
      : null;
  }, [config, source, uploadMbps, encoders]);

  return {
    config,
    left,
    planned,
    source,
    comparison,
    ready: (knownStream || answered) && (encoders.length > 0 || encodersError),
  };
}

/** The line under the name of a mode, true for the destinations and the OBS of right now. */
export function noteText(note: Note, { t, tp }: I18n): string {
  switch (note.kind) {
    case "refused":
    case "sideways":
    case "maybeSideways":
    case "stretched":
      return tp(`encoding.note.${note.kind}`, note.count);
    case "same":
      return t("encoding.note.same", { mode: t(modeTitleKey(note.as)) });
    default:
      return t(`encoding.note.${note.kind}`);
  }
}

export const HEFTS: Record<Heft, MessageKey> = {
  none: "encoding.weight.none",
  hardly: "encoding.weight.hardly",
  some: "encoding.weight.some",
  heavy: "encoding.weight.heavy",
  over: "encoding.weight.over",
  unknown: "encoding.weight.unknown",
};

/** The three modes as one choice: arrows walk them, and each says what it gives. */
export function ModePicker({
  className,
  option,
  children,
}: {
  className?: string;
  option: (picked: boolean) => string;
  children: (mode: EncodingMode, picked: boolean) => ReactNode;
}) {
  const { t } = useI18n();
  const mode = useStore((s) => s.config?.mode);
  const setMode = useStore((s) => s.setMode);
  const group = useRef<HTMLDivElement>(null);
  const walk = (event: KeyboardEvent, at: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    const next = (at + step + MODES.length) % MODES.length;
    setMode(MODES[next]);
    const radios =
      group.current!.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    radios[next].focus();
  };
  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label={t("encoding.modes.label")}
      className={className}
    >
      {MODES.map((one, at) => {
        const picked = one === mode;
        return (
          <button
            key={one}
            type="button"
            role="radio"
            aria-checked={picked}
            tabIndex={picked ? 0 : -1}
            data-on-brass={picked ? "" : undefined}
            onClick={() => setMode(one)}
            onKeyDown={(event) => walk(event, at)}
            className={cn("text-left transition-colors", option(picked))}
          >
            {children(one, picked)}
          </button>
        );
      })}
    </div>
  );
}
