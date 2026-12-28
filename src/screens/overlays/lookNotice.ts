import { toast, useToasts } from "../../lib/toast";

let last = "";

/** Says what became of the look, with the way back. Only the last one: two would contradict. */
export function lookNotice(message: string, undo: string, back: () => void) {
  useToasts.getState().dismiss(last);
  toast.undo(message, undo, back);
  const { toasts } = useToasts.getState();
  last = toasts[toasts.length - 1].id;
}
