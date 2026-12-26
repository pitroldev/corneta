export const IS_TAURI =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const system = typeof navigator === "undefined" ? "" : navigator.platform;
export const IS_MAC = /Mac/.test(system);
export const IS_LINUX = /Linux/.test(system);
export const IS_WINDOWS = /Win/.test(system);

/** Must match commands::START_CANCELLED in Rust. This cancellation code is never localized. */
export const START_CANCELLED = "corneta:start-cancelled";
