import type { AuthStatus } from "../../lib/api/types";
import type { AccountProviderSpec } from "../types";

interface InstagramStatus {
  instagram: boolean;
  instagramLogin: string | null;
  /** Meta's sign-in runs through the setup API, so there is none without it. */
  instagramReady: boolean;
}

export const instagramAccount: AccountProviderSpec = {
  id: "instagram",
  name: "Instagram",
  connect: "auto-broadcast",
  // Meta publishes no limit; the backend opens the live without a title it refuses.
  streamInfo: { titleMax: 140, fixedOnAir: true },
  pt: { with: "com o Instagram", of: "do Instagram", on: "no Instagram" },
  readStatus(status) {
    const a = status as AuthStatus & InstagramStatus;
    return {
      login: a.instagram
        ? { state: "connected", login: a.instagramLogin ?? undefined }
        : { state: "out" },
      oauthReady: a.instagramReady,
    };
  },
};
