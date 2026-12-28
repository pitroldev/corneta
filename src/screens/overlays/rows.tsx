/** The lines "More settings" is made of: what it is on the left, its control on the right. */
import { useState, type ReactNode } from "react";
import { Select, type SelectOption } from "../../components/Select";
import { Slider } from "../../components/Slider";
import { Toggle } from "../../components/ui";

export function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-10 min-w-0 items-center justify-between gap-3">
      <span className="min-w-0 text-[13px] font-semibold leading-tight text-ink-muted">
        {label}
      </span>
      {children}
    </div>
  );
}

export function PickRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: SelectOption<string>[];
  onChange: (value: string) => void;
}) {
  return (
    <Row label={label}>
      <span className="w-44 shrink-0">
        <Select
          size="sm"
          value={value}
          options={options}
          onChange={onChange}
          aria-label={label}
        />
      </span>
    </Row>
  );
}

export function SwitchRow({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Row label={label}>
      <Toggle checked={on} onChange={onChange} label={label} />
    </Row>
  );
}

export function AmountRow({
  label,
  value,
  min,
  max,
  text,
  onPreview,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  text: (value: number) => string;
  /** Receives every step of a drag, then null once it ends. */
  onPreview?: (value: number | null) => void;
  onChange: (value: number) => void;
}) {
  const [dragged, setDragged] = useState<number | null>(null);
  return (
    <Row label={label}>
      <span className="flex w-44 shrink-0 items-center gap-2">
        <Slider
          className="min-w-0 flex-1"
          value={value}
          min={min}
          max={max}
          showValue={false}
          formatValue={text}
          onPreview={(next) => {
            setDragged(next);
            onPreview?.(next);
          }}
          onChange={onChange}
          aria-label={label}
        />
        <span className="w-14 shrink-0 text-right text-xs font-bold tabular-nums text-ink">
          {text(dragged ?? value)}
        </span>
      </span>
    </Row>
  );
}
