import type { KeyboardEvent } from "react";
import { Button } from "../../components/ui";

/** Asks before something that does not come back, in the place of what it is about. */
export function Ask({
  question,
  yes,
  no,
  busy = false,
  onYes,
  onNo,
}: {
  question: string;
  yes: string;
  no: string;
  busy?: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const leave = (event: KeyboardEvent) => {
    if (event.key === "Escape") onNo();
  };
  return (
    <div
      role="group"
      aria-label={question}
      className="flex min-h-[52px] items-center gap-2 rounded-md bg-surface-2 py-1.5 pl-4 pr-2"
    >
      <p className="min-w-0 flex-1 text-sm font-semibold">{question}</p>
      <Button
        variant="ghost"
        size="sm"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- It takes the place of the button that asked, on the answer that changes nothing.
        autoFocus
        onKeyDown={leave}
        onClick={onNo}
      >
        {no}
      </Button>
      <Button
        variant="danger"
        size="sm"
        loading={busy}
        onKeyDown={leave}
        onClick={onYes}
      >
        {yes}
      </Button>
    </div>
  );
}
