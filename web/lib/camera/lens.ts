/** One camera of the phone. */
export type Facing = "environment" | "user";

/** Why there is no picture. An app that opens links inside itself may not have the camera at all. */
export type Trouble = "blocked" | "missing" | "busy" | "unsupported";

/** What browsers on phones have and the types do not. */
interface Extras {
  torch?: boolean;
  zoom?: { min: number; max: number };
}
type ExtraSettings = MediaTrackSettings & { zoom?: number };
type ExtraConstraints = MediaTrackConstraintSet & {
  torch?: boolean;
  zoom?: number;
};

const ZOOMS = [0.5, 1, 2, 4];

export async function openLens(facing: Facing): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: facing,
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 },
    },
  });
  return stream.getVideoTracks()[0]!;
}

export function troubleOf(error: unknown): Trouble {
  switch (error instanceof Error && error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "blocked";
    case "NotFoundError":
    case "OverconstrainedError":
      return "missing";
    default:
      return "busy";
  }
}

export interface Lens {
  facing: Facing | null;
  /** Null when it has no light. */
  light: boolean | null;
  zoom: number;
  zooms: number[];
}

export function lensOf(track: MediaStreamTrack): Lens {
  const { torch, zoom } = (track.getCapabilities?.() ?? {}) as Extras;
  const settings = track.getSettings() as ExtraSettings;
  return {
    facing: (settings.facingMode as Facing | undefined) ?? null,
    light: torch ? false : null,
    zoom: settings.zoom ?? 1,
    zooms: zoom ? ZOOMS.filter((z) => z >= zoom.min && z <= zoom.max) : [],
  };
}

export const adjust = (track: MediaStreamTrack, change: ExtraConstraints) =>
  track.applyConstraints({ advanced: [change] });
