import { Flag, Skull, Star, Trophy, type LucideIcon } from "lucide-react";
import type { CounterIcon } from "./types";

/** The overlay page draws the same shapes. */
export const COUNTER_ICONS: Record<CounterIcon, LucideIcon> = {
  skull: Skull,
  trophy: Trophy,
  flag: Flag,
  star: Star,
};
