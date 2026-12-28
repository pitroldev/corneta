import type { SliceContext, State } from "./types";

export function createNavigationSlice({
  set,
}: SliceContext): Pick<
  State,
  | "unseenReport"
  | "markReportSeen"
  | "tourNonce"
  | "replayTour"
  | "setupOpen"
  | "setSetupOpen"
  | "settingsTopic"
  | "openSettingsTopic"
  | "navRequest"
  | "requestNavigate"
  | "chatConfigRequest"
  | "requestChatConfig"
  | "reportRequest"
  | "openReport"
> {
  return {
    unseenReport: false,
    markReportSeen() {
      set({ unseenReport: false });
      try {
        localStorage.setItem("corneta.lastSeenReportAt", String(Date.now()));
      } catch {
        /* Unavailable storage may repeat the unread badge but must not block navigation. */
      }
    },
    tourNonce: 0,
    replayTour() {
      set((s) => ({ tourNonce: s.tourNonce + 1 }));
    },
    setupOpen: false,
    setSetupOpen(open) {
      set({ setupOpen: open });
    },
    settingsTopic: null,
    openSettingsTopic(topic) {
      set({ settingsTopic: topic });
    },
    navRequest: null,
    requestNavigate(screen) {
      set({ navRequest: screen });
    },
    chatConfigRequest: null,
    requestChatConfig(tab) {
      set({ chatConfigRequest: tab });
    },
    reportRequest: null,
    openReport(id) {
      set({ reportRequest: id, ...(id && { navRequest: "reports" }) });
    },
  };
}
