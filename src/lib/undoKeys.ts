import { IS_LINUX, IS_TAURI } from "./api/runtime";

const FIELDS = "input, textarea, [contenteditable='true']";

/** WebKitGTK leaves undo and redo to each program, so these keys would do nothing in a text field. */
export function undoKeys(
  event: Pick<
    KeyboardEvent,
    | "key"
    | "ctrlKey"
    | "shiftKey"
    | "altKey"
    | "metaKey"
    | "defaultPrevented"
    | "target"
    | "preventDefault"
  >,
) {
  if (
    !event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.defaultPrevented ||
    !(event.target as Element | null)?.matches?.(FIELDS)
  )
    return;
  const key = event.key.toLowerCase();
  const command =
    key === "y" || (key === "z" && event.shiftKey)
      ? "redo"
      : key === "z"
        ? "undo"
        : null;
  if (!command) return;
  event.preventDefault();
  document.execCommand(command);
}

if (IS_TAURI && IS_LINUX) window.addEventListener("keydown", undoKeys);
