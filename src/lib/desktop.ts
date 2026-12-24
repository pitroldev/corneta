import { useEffect, useState } from "react";
import { api } from "./api";

/** What the desktop answers, or `assumed` until it does. */
function useDesktop(ask: () => Promise<boolean>, assumed: boolean): boolean {
  const [answer, setAnswer] = useState(assumed);
  useEffect(() => {
    let open = true;
    void ask()
      .then((value) => {
        if (open) setAnswer(value);
      })
      .catch(() => {});
    return () => {
      open = false;
    };
  }, [ask]);
  return answer;
}

const hasTray = () => api.hasTray();
const canPinWindows = () => api.canPinWindows();

/** Whether closing the window can hide Corneta. */
export const useHasTray = () => useDesktop(hasTray, true);

/** Whether Corneta itself can keep a window on top. */
export const useCanPinWindows = () => useDesktop(canPinWindows, true);
