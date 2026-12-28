import { useId, type ReactNode, type Ref } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";

/** One subject of the report, closed until someone wants it. Its content only exists while open. */
export function ReportFold({
  title,
  fact,
  open,
  onToggle,
  ref,
  children,
}: {
  title: string;
  /** What it says, in a few words. */
  fact?: ReactNode;
  open: boolean;
  onToggle: () => void;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section ref={ref} className="scroll-mt-3">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={onToggle}
          className="group flex min-h-14 w-full items-center gap-4 rounded-lg px-5 py-2.5 text-left text-[17px] transition-colors hover:bg-surface-2 focus-visible:-outline-offset-3!"
        >
          <span className="w-44 shrink-0 text-balance">{title}</span>
          <span className="min-w-0 flex-1 truncate font-sans text-[13px] leading-5 font-medium tracking-normal text-ink-muted">
            {fact}
          </span>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 text-ink-faint transition-transform group-hover:text-ink",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </h3>
      {open && (
        <div id={id} className="px-5 pt-1 pb-6">
          {children}
        </div>
      )}
    </section>
  );
}
