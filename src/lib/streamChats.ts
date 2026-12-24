import { srcLabel } from "./chatSend";
import type { AppSettings } from "./types";

/** Whether viewers see this message in the stream's chat overlay. */
export function shownOnStream(
  settings: Pick<AppSettings, "chatSources" | "overlayChatHidden">,
  message: { platform: string; source: string },
): boolean {
  const hidden = settings.overlayChatHidden ?? [];
  return !(settings.chatSources ?? []).some(
    (source) =>
      hidden.includes(source.id) &&
      source.platform === message.platform &&
      srcLabel(source) === message.source,
  );
}
