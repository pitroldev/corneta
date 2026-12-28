import {
  AudioLines,
  BellRing,
  ChevronDown,
  Info,
  Snowflake,
  VolumeX,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { Choice } from "../../components/Choice";
import { Popup, type PopupTrigger } from "../../components/Popup";
import { Button, IconButton } from "../../components/ui";
import { useT, type MessageKey } from "../../lib/i18n";
import type { Protection, ProtectionId } from "../../lib/protections";
import { useStore } from "../../lib/store";

function BitratePreview() {
  return (
    <svg
      viewBox="0 0 128 72"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full"
    >
      <path
        d="M2 16 H44 L64 40 H84 L126 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="4 3"
        className="text-bad/70"
      />
      <path
        d="M2 26 H44 L64 50 H84 L126 26 V72 H2 Z"
        fill="currentColor"
        className="text-brass/20"
      />
      <path
        d="M2 26 H44 L64 50 H84 L126 26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        className="text-brass"
      />
    </svg>
  );
}

function LoudnessPreview() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="relative h-4 w-3/5 overflow-hidden rounded-sm bg-night">
        <div className="absolute inset-y-0 left-[45%] right-[25%] bg-ok/40" />
        <div className="absolute inset-y-0 left-[58%] w-1.5 rounded-sm bg-ok" />
      </div>
      <AudioLines
        className="absolute right-3 top-3 size-5 text-brass"
        strokeWidth={2.4}
      />
    </div>
  );
}

function BlackScreenPreview() {
  return (
    <div className="absolute inset-3">
      <div className="size-full rounded-sm bg-black ring-1 ring-border" />
      <BellRing
        className="absolute right-2 top-2 size-5 text-brass"
        strokeWidth={2.4}
      />
    </div>
  );
}

function FrozenPreview() {
  return (
    <div className="absolute inset-3">
      <div className="flex size-full items-end gap-2 rounded-sm bg-night p-3 ring-1 ring-border">
        <div className="h-2/5 w-1/4 rounded-[2px] bg-ink-faint/40" />
        <div className="h-3/5 w-1/4 rounded-[2px] bg-ink-faint/40" />
        <div className="h-1/3 w-1/4 rounded-[2px] bg-ink-faint/40" />
      </div>
      <Snowflake
        className="absolute right-2 top-2 size-5 text-brass"
        strokeWidth={2.4}
      />
    </div>
  );
}

function SilentPreview() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="h-1 w-3/5 rounded-full bg-ink-faint/50" />
      <VolumeX
        className="absolute right-3 top-3 size-5 text-brass"
        strokeWidth={2.4}
      />
    </div>
  );
}

const PREVIEWS: Record<Exclude<ProtectionId, "brb">, ComponentType> = {
  bitrate: BitratePreview,
  loudness: LoudnessPreview,
  blackScreen: BlackScreenPreview,
  frozen: FrozenPreview,
  silent: SilentPreview,
};

type AboutProps = Pick<Protection, "name" | "about">;

/** What sets a protection off and what it does then, in a box beside its row. */
export function ProtectionAbout({
  id,
  name,
  about,
  button,
  children,
}: AboutProps & {
  id: keyof typeof PREVIEWS;
  /** Opens the box in place of the ⓘ. */
  button?: (trigger: PopupTrigger) => ReactNode;
  children?: ReactNode;
}) {
  const t = useT();
  const Preview = PREVIEWS[id];
  const label = t("protections.about", { name: t(name) });
  return (
    <Popup
      label={label}
      trigger={
        button ??
        ((trigger) => (
          <IconButton label={label} className="-mr-2" {...trigger}>
            <Info className="size-4" aria-hidden />
          </IconButton>
        ))
      }
    >
      <div
        aria-hidden
        className="relative h-28 overflow-hidden rounded-sm bg-surface-3"
      >
        <Preview />
      </div>
      <p className="mt-3 text-[13px] leading-snug text-ink-muted">{t(about)}</p>
      {children}
    </Popup>
  );
}

/** Persisted values, in LUFS. */
const TARGETS: { lufs: number; label: MessageKey }[] = [
  { lufs: -14, label: "settings.loudness.target.minus14" },
  { lufs: -16, label: "settings.loudness.target.minus16" },
  { lufs: -18, label: "settings.loudness.target.minus18" },
];

/** While the protection is on, the box of the volume also picks the target. */
export function LoudnessAbout(props: AboutProps) {
  const t = useT();
  const on = useStore((s) => s.config!.settings.loudnessNormalize);
  const target = useStore((s) => s.config!.settings.loudnessTargetLufs);
  const setSettings = useStore((s) => s.setSettings);
  if (!on) return <ProtectionAbout id="loudness" {...props} />;
  const label = t("settings.loudness.target.label");
  const options = TARGETS.map((one) => ({
    value: String(one.lufs),
    label: t(one.label),
  }));
  const picked =
    options.find((one) => one.value === String(target))?.label ?? target;
  return (
    <ProtectionAbout
      id="loudness"
      {...props}
      button={(trigger) => (
        <Button
          id="protection-loudness-target"
          size="sm"
          variant="ghost"
          className="-mr-2"
          aria-label={`${label}: ${picked}`}
          {...trigger}
        >
          {picked}
          <ChevronDown className="size-4" aria-hidden />
        </Button>
      )}
    >
      <p className="mb-1.5 mt-3 font-semibold">{label}</p>
      <Choice
        size="sm"
        label={label}
        value={String(target)}
        options={options}
        onChange={(lufs) => setSettings({ loudnessTargetLufs: Number(lufs) })}
      />
    </ProtectionAbout>
  );
}
