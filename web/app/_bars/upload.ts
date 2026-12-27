import type { PlatformId } from "../_components/platform-logos";

// The desktop app's own upload estimate in its recommended quality mode, checked against
// src/lib/estimates.ts by upload.test.ts.

type Rate = { video: number; audio: number; upright?: true };

/** Recommended bitrates of each destination, in kbps. */
export const RATES: Record<PlatformId, Rate> = {
  twitch: { video: 6000, audio: 160 },
  youtube: { video: 9000, audio: 192 },
  kick: { video: 6000, audio: 160 },
  facebook: { video: 4000, audio: 128 },
  tiktok: { video: 3000, audio: 128, upright: true },
  instagram: { video: 2500, audio: 128, upright: true },
  x: { video: 3000, audio: 128 },
  custom: { video: 4500, audio: 160 },
};

/**
 * Upload each destination takes, in Mbps. Landscape destinations share one copied picture, so the
 * lowest limit among them sets it for all; upright ones get a picture of their own.
 */
export function uploads(chosen: readonly PlatformId[]) {
  const shared = Math.min(
    ...chosen.filter((id) => !RATES[id].upright).map((id) => RATES[id].video),
  );
  return new Map(
    chosen.map((id) => {
      const { video, audio, upright } = RATES[id];
      return [id, ((upright ? video : shared) + audio) / 1000];
    }),
  );
}

/** The app asks for a fifth more than the stream needs before calling it comfortable. */
export const fits = (needed: number, upload: number) =>
  upload >= needed * 1.2 ? "ok" : upload >= needed ? "tight" : "short";

export interface Place {
  /** Where it starts, in Mbps from the left end of the shelf; for "off", its order in the box. */
  at: number;
  mbps: number;
  state: "in" | "spill" | "off";
}

/** Lines the destinations up like books: what the upload holds goes in, the rest is left leaning outside. */
export function shelve<Id extends PlatformId>(
  ids: readonly Id[],
  chosen: readonly Id[],
  upload: number,
) {
  const cost = uploads(chosen);
  const places = new Map<Id, Place>();
  let taken = 0;
  let spilled = upload;
  let out = 0;
  for (const id of ids) {
    const mbps = cost.get(id);
    if (!mbps) places.set(id, { at: out++, mbps: 0, state: "off" });
    else if (taken + mbps <= upload) {
      places.set(id, { at: taken, mbps, state: "in" });
      taken += mbps;
    } else {
      places.set(id, { at: spilled, mbps, state: "spill" });
      spilled += mbps;
    }
  }
  return places;
}
