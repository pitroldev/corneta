import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useT } from "../../lib/i18n";
import type { AppSettings } from "../../lib/types";
import { cn } from "../../lib/utils";

const TALK = [78, 52, 90, 64, 44, 84, 58, 72];

const Message = ({ width }: { width: number }) => (
  <span className="flex h-2 items-center gap-1">
    <span className="size-1.5 shrink-0 rounded-[2px] bg-info" />
    <span
      className="h-1 rounded-full bg-ink-faint/50"
      style={{ width: `${width}%` }}
    />
  </span>
);

const Alert = () => (
  <span className="flex h-4 shrink-0 items-center gap-1 rounded-[3px] bg-brass/20 px-1">
    <span className="h-1 flex-1 rounded-full bg-brass/70" />
    <span className="grid size-2.5 place-items-center rounded-[2px] bg-brass text-brass-ink">
      <Check className="size-2" strokeWidth={4} />
    </span>
  </span>
);

const Panel = ({
  title,
  className,
  children,
}: {
  title?: string;
  className?: string;
  children: ReactNode;
}) => (
  <span
    className={cn(
      "flex min-h-0 min-w-0 flex-col justify-end gap-1 overflow-hidden rounded-sm bg-surface p-1.5",
      className,
    )}
  >
    {title && (
      <span className="mb-auto truncate text-[10px] leading-3 font-bold text-ink-muted">
        {title}
      </span>
    )}
    {children}
  </span>
);

/** The floating window in small, so an option shows what it does before the window opens. */
export function PopoutPicture({
  split,
  layout,
  alertsFirst,
}: {
  split: boolean;
  layout: AppSettings["chatBothLayout"];
  alertsFirst: boolean;
}) {
  const t = useT();
  const side = layout === "row";
  return (
    <div
      aria-hidden
      className="flex h-44 w-40 shrink-0 flex-col overflow-hidden rounded-md border-2 border-border bg-bg"
    >
      <span className="flex h-4 shrink-0 items-center gap-1 bg-panel px-1.5">
        <span className="size-2 rounded-[2px] bg-brass" />
        <span className="ml-auto h-0.5 w-1.5 bg-ink-faint" />
        <span className="size-1.5 rounded-[1px] border border-ink-faint" />
      </span>
      {split ? (
        <span
          className={cn(
            "flex min-h-0 flex-1 gap-1 p-1",
            side
              ? alertsFirst
                ? "flex-row-reverse"
                : "flex-row"
              : alertsFirst
                ? "flex-col-reverse"
                : "flex-col",
          )}
        >
          <Panel title={t("chat.popout.tab.chat")} className="flex-[1.6]">
            {TALK.slice(0, side ? 8 : 4).map((width) => (
              <Message key={width} width={width} />
            ))}
          </Panel>
          <Panel title={t("chat.popout.tab.alerts")} className="flex-1">
            <Alert />
            {side && <Alert />}
          </Panel>
        </span>
      ) : (
        <Panel className="m-1 flex-1">
          {TALK.slice(0, 3).map((width) => (
            <Message key={width} width={width} />
          ))}
          <Alert />
          {TALK.slice(3, 6).map((width) => (
            <Message key={width} width={width} />
          ))}
          <Alert />
          {TALK.slice(6).map((width) => (
            <Message key={width} width={width} />
          ))}
        </Panel>
      )}
      <span className="mx-1 mb-1 h-3.5 shrink-0 rounded-[3px] border border-border bg-surface-2" />
    </div>
  );
}
