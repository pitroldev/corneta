import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Toggle } from "../../components/ui";
import { cn } from "../../lib/utils";

/** One setting: what it is on the left, its control on the right, and `below` whatever needs room. */
export function SettingRow({
  id,
  title,
  desc,
  children,
  below,
}: {
  /** The line of `settingLines` this row is, where the search lands. */
  id?: string;
  title: ReactNode;
  desc?: ReactNode;
  children?: ReactNode;
  below?: ReactNode;
}) {
  return (
    <div
      data-setting-row
      className="border-t border-border-soft py-3 first:border-t-0"
    >
      <div className="flex min-h-10 items-center gap-4">
        <div className="min-w-0 flex-1">
          <span
            id={id}
            tabIndex={-1}
            className="text-[15px] font-semibold outline-none"
          >
            {title}
          </span>
          {desc && (
            <div className="mt-0.5 text-[13px] leading-snug text-ink-muted">
              {desc}
            </div>
          )}
        </div>
        {children}
      </div>
      {below}
    </div>
  );
}

export function SettingToggle({
  title,
  checked,
  onChange,
  disabled,
  ...row
}: {
  id?: string;
  title: string;
  desc?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <SettingRow title={title} {...row}>
      <Toggle
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        label={title}
      />
    </SettingRow>
  );
}

/** A line that opens: what is rare or technical in a topic. */
export function SettingFold({
  title,
  desc,
  startOpen,
  children,
}: {
  title: string;
  desc?: string;
  startOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Collapsible.Root
      defaultOpen={startOpen}
      className="border-t border-border-soft first:border-t-0"
    >
      <Collapsible.Trigger className="group flex min-h-16 w-full items-center gap-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{title}</span>
          {desc && (
            <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">
              {desc}
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden
          className="size-5 shrink-0 text-ink-faint transition-transform group-hover:text-ink group-data-[state=open]:rotate-90"
        />
      </Collapsible.Trigger>
      <Collapsible.Content>{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}

/** The small print that closes a topic. */
export function SettingNote({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "border-t border-border-soft pt-3 text-xs leading-relaxed text-ink-faint",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-muted">
      {label}
      {children}
    </label>
  );
}
