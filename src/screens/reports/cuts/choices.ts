import { create } from "zustand";

/** What was last chosen for a cut, while the app is open. */
export const useCutChoices = create<{
  upright: boolean;
  /** Where cuts go; empty is the system's folder of videos. */
  dir: string;
}>()(() => ({ upright: false, dir: "" }));

export const chooseForCuts = useCutChoices.setState;
