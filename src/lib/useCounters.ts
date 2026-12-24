import { useEffect, useState } from "react";
import { api } from "./api";
import type { CounterState } from "./types";

/** Every counter with its number; the phone, a shortcut or another window may change them. */
export function useCounters(): CounterState[] {
  const [counters, setCounters] = useState<CounterState[]>([]);
  useEffect(() => api.subscribeCounters(setCounters), []);
  return counters;
}
