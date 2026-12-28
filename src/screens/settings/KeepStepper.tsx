import { Minus, Plus } from "lucide-react";
import { Button } from "../../components/ui";
import { useT } from "../../lib/i18n";
import {
  MAX_KEEP_GB,
  MIN_KEEP_GB,
  stepKeepGb,
  typedKeepGb,
} from "../../lib/recordingSpace";
import { draftInputProps, useDraft } from "../../lib/useDraft";

/** How many GB the recordings may take: a step at a time, or typed. */
export function KeepStepper({
  gb,
  onChange,
}: {
  gb: number;
  onChange: (gb: number) => void;
}) {
  const t = useT();
  const typed = useDraft(
    String(gb),
    (text) => onChange(Number(text)),
    (text) => String(typedKeepGb(text, gb)),
  );
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        size="sm"
        className="w-9 px-0"
        aria-label={t("settings.record.keep.less")}
        disabled={gb <= MIN_KEEP_GB}
        onClick={() => onChange(stepKeepGb(gb, false))}
      >
        <Minus className="size-4" aria-hidden />
      </Button>
      <label className="flex h-9 min-w-20 items-center justify-center gap-1 rounded-md border-2 border-transparent px-1.5 font-display text-lg font-extrabold tabular-nums hover:border-border focus-within:border-brass">
        <input
          {...draftInputProps(typed)}
          inputMode="numeric"
          maxLength={4}
          style={{ width: `${typed.value.length || 1}ch` }}
          aria-label={t("settings.record.keep.label")}
          className="bg-transparent text-right outline-none"
        />
        GB
      </label>
      <Button
        size="sm"
        className="w-9 px-0"
        aria-label={t("settings.record.keep.more")}
        disabled={gb >= MAX_KEEP_GB}
        onClick={() => onChange(stepKeepGb(gb, true))}
      >
        <Plus className="size-4" aria-hidden />
      </Button>
    </div>
  );
}
