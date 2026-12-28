import { obsState, type ObsState } from "../../lib/settingsState";
import { useStore } from "../../lib/store";
import { useEncoder } from "../../lib/useEncoder";

export const useOnAir = () =>
  useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );

/** With `asked`, what OBS last answered counts even during a live. */
export function useObsState(asked = false): ObsState {
  const { app } = useEncoder();
  const byHand = useStore((s) => s.config!.settings.obsManual);
  const env = useStore((s) => s.obsEnv);
  const obs = useStore((s) => s.obs);
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const onAir = useOnAir() && !asked;
  return obsState({ app, byHand, env, obs, onAir, ingestLive });
}
