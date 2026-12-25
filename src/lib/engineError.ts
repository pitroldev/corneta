import type { MessageKey } from "./i18n";

/** What stopped the live, grouped by the fix the Live screen can offer. */
export type EngineErrorCause = "port" | "ingest" | "generic";

const INGEST_CODES = new Set([
  // A taken port that is not the ingest's: moving the ingest would not free it.
  "local_port_in_use",
  "mediamtx_died",
  "mediamtx_spawn_failed",
  "mediamtx_sidecar_missing",
  "mediamtx_config_path_failed",
  "mediamtx_config_write_failed",
]);

export function engineErrorCause(code: string | undefined): EngineErrorCause {
  if (code === "ingest_port_in_use") return "port";
  return code && INGEST_CODES.has(code) ? "ingest" : "generic";
}

interface EngineErrorText {
  title: MessageKey;
  hint?: MessageKey;
}

const NEVER_STARTED: Record<EngineErrorCause, EngineErrorText> = {
  port: { title: "golive.error.port.title", hint: "golive.error.port.hint" },
  ingest: {
    title: "golive.error.ingest.title",
    hint: "golive.error.ingest.hint",
  },
  generic: { title: "golive.error.title" },
};
const FELL: Record<EngineErrorCause, EngineErrorText> = {
  port: {
    title: "golive.error.fell.port.title",
    hint: "golive.error.fell.port.hint",
  },
  ingest: {
    title: "golive.error.fell.ingest.title",
    hint: "golive.error.fell.ingest.hint",
  },
  generic: { title: "golive.error.fell.title" },
};

/** Viewers saw a live that fell, so its panel must not say that nothing went out. */
export const engineErrorText = (cause: EngineErrorCause, fell: boolean) =>
  (fell ? FELL : NEVER_STARTED)[cause];
