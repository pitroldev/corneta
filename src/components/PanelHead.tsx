import type { ComponentType, ReactNode } from "react";
import { useI18n } from "../lib/i18n";

/** The top of a panel of the big window. */
export function PanelHead({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  /** How many wait for the streamer; nothing at zero. */
  count: number;
  children?: ReactNode;
}) {
  const { fmt } = useI18n();
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border-soft pl-4 pr-2">
      <Icon className="size-[18px] shrink-0 text-brass" />
      <h3 className="truncate text-lg leading-normal">{title}</h3>
      {count > 0 && (
        <span className="rounded-sm bg-surface-3 px-1.5 font-display text-sm font-extrabold tabular-nums">
          {fmt.num(count)}
        </span>
      )}
      <span className="ml-auto flex items-center">{children}</span>
    </div>
  );
}
