import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { RecordDirCheck } from "../../lib/types";
import { errMsg } from "../../lib/utils";

/** The folder of the recordings and what the native side says of it. */
export function useRecordingFolder() {
  const dir = useStore((s) => s.config!.settings.recordVideoDir);
  const setSettings = useStore((s) => s.setSettings);
  const [check, setCheck] = useState<RecordDirCheck | null>(null);
  // Keep rejected folders separate: check describes the active recording directory.
  const [rejected, setRejected] = useState<{
    path: string;
    error?: string;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const generation = useRef(0);
  const accepted = useRef<{ path: string; result: RecordDirCheck } | null>(
    null,
  );
  const validate = useCallback(
    async (path: string, selecting = false) => {
      const id = ++generation.current;
      setChecking(true);
      setUnavailable(false);
      setRejected(null);
      if (!selecting) setCheck(null);
      try {
        const c = await api.recordCheckDir(path);
        if (generation.current !== id || !mounted.current) return;
        if (selecting && !c.ok) {
          setRejected({ path, error: c.error });
          return;
        }
        setCheck(c);
        if (selecting) {
          accepted.current = { path, result: c };
          setSettings({ recordVideoDir: path });
        }
      } catch (e) {
        if (id === generation.current && mounted.current) {
          setUnavailable(true);
          toast.error(errMsg(e));
        }
      } finally {
        if (id === generation.current && mounted.current) setChecking(false);
      }
    },
    [setSettings],
  );

  useEffect(() => {
    generation.current++;
    const recent = accepted.current;
    accepted.current = null;
    if (recent?.path === dir) setCheck(recent.result);
    else void validate(dir);
  }, [dir, validate]);

  const pick = async () => {
    const id = generation.current;
    try {
      const chosen = await api.recordPickDir();
      if (chosen && mounted.current && generation.current === id)
        await validate(chosen, chosen !== dir);
    } catch (e) {
      if (mounted.current) toast.error(errMsg(e));
    }
  };

  return {
    dir,
    check,
    rejected,
    checking,
    unavailable,
    pick,
    checkAgain: () => void validate(dir),
    useDefault: () => setSettings({ recordVideoDir: "" }),
  };
}
