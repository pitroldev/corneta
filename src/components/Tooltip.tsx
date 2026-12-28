import { Fragment, isValidElement, type ReactNode } from "react";
import * as RTooltip from "@radix-ui/react-tooltip";
import { cn } from "../lib/utils";

/** Use a single child as the trigger so aria-describedby reaches the focused element. Text and fragments need a wrapper. */
export function Tooltip({
  children,
  content,
  side = "top",
  className,
}: {
  children: ReactNode;
  content: ReactNode;
  side?: "top" | "right";
  className?: string;
}) {
  const single = isValidElement(children) && children.type !== Fragment;
  return (
    <RTooltip.Root>
      <RTooltip.Trigger
        asChild
        className={className}
        onFocus={(event) => {
          // A focus that the app moves here is not someone asking what this is.
          if (!event.currentTarget.matches(":focus-visible"))
            event.preventDefault();
        }}
      >
        {single ? children : <span className="inline-flex">{children}</span>}
      </RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            "z-[100] w-max max-w-64 rounded-md border-2 border-ink bg-panel px-2.5 py-1.5",
            "text-left text-[11px] font-medium normal-case leading-snug text-ink",
            "pop-sm",
          )}
        >
          {content}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}
