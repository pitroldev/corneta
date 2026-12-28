import { tauriApi } from "./api/native";
import { IS_TAURI } from "./api/runtime";
import { CornetaApi } from "./api/types";
export { IS_TAURI, START_CANCELLED } from "./api/runtime";
export type {
  AccountChatChannel,
  BatchClipResult,
  BatchClipSpec,
  ChatReply,
  ClipExportFormat,
  ClipProgressEvent,
  ClipSegmentSlice,
  CornetaApi,
  MesaServerInfo,
  OverlayInfo,
  RemoteRevoke,
  SavedClip,
  ShortcutAction,
  SignOutOutcome,
} from "./api/types";

export let api: CornetaApi = tauriApi();
export function startClient(start: () => void) {
  if (IS_TAURI) return start();
  void import("./api/demo").then(({ mockApi }) => {
    api = mockApi();
    start();
  });
}
