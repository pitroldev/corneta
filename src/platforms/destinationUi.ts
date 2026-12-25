import type { ComponentType, ReactNode } from "react";
import type { PlatformId, Target } from "../lib/types";
import { instagramUi } from "./instagram/ui";

export interface GuideProps {
  target: Target;
  /** The user chose the key over the account. */
  pasting: boolean;
  onPaste: () => void;
  children: ReactNode;
}

/** UI for destinations that need more than an address and a key; the others use the shared rows. */
export interface DestinationUi {
  /** Takes the place of the platform's note; the address and key fields come as children. */
  Guide?: ComponentType<GuideProps>;
  /** What is still up to the streamer on the platform's own site once the video gets there. */
  OnAirStep?: ComponentType<{ targetId: string }>;
}

export const DESTINATION_UI: Partial<Record<PlatformId, DestinationUi>> = {
  instagram: instagramUi,
};
