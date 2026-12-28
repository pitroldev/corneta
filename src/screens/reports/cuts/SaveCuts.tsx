import {
  LoaderCircle,
  RectangleHorizontal,
  RectangleVertical,
  Scissors,
} from "lucide-react";
import { Choice } from "../../../components/Choice";
import { Button } from "../../../components/ui";
import { useT, type I18n } from "../../../lib/i18n";
import { cn } from "../../../lib/utils";
import { cancelSaving, useSaving, type SavingJob } from "./saving";

function working({ phase, done, total, part }: SavingJob, t: I18n["t"]) {
  const count = { n: Math.min(done + 1, total), total };
  if (phase === "camera")
    return total > 1 ? t("cut.saving.cameras", count) : t("cut.saving.camera");
  return total > 1
    ? t("cut.saving.several", count)
    : t("cut.saving", { n: Math.round(part * 100) });
}

/** The main button of both screens, which turns into its own progress. */
export function SaveCuts({
  label,
  mine,
  disabled,
  onSave,
}: {
  label: string;
  /** What is being saved was asked for on this screen. */
  mine: boolean;
  disabled: boolean;
  onSave: () => void;
}) {
  const t = useT();
  const job = useSaving((s) => s.job);
  const busy = mine && job !== null;
  // Without a job of its own, it waits for someone to choose where the file goes.
  const off = disabled || mine === (job === null);
  return (
    <>
      {busy && (
        <Button
          variant="ghost"
          className="h-11"
          disabled={job.cancelling}
          onClick={cancelSaving}
        >
          {t(job.cancelling ? "cut.cancelling" : "cut.cancel")}
        </Button>
      )}
      <Button
        variant="primary"
        // A button that becomes `disabled` drops the focus of whoever just pressed it.
        aria-disabled={busy || off || undefined}
        aria-busy={busy || undefined}
        className={cn(
          "relative h-11 min-w-44 overflow-hidden px-6 text-base",
          off &&
            !busy &&
            "pointer-events-none opacity-40 aria-disabled:shadow-none",
        )}
        onClick={busy || off ? undefined : onSave}
      >
        {busy ? (
          <LoaderCircle
            className="size-[18px] animate-spin motion-reduce:animate-none"
            aria-hidden
          />
        ) : (
          <Scissors className="size-[18px]" aria-hidden />
        )}
        <span className="tabular-nums">{busy ? working(job, t) : label}</span>
        {busy && (job.phase === "files" || job.total > 1) && (
          <span
            role="progressbar"
            aria-label={t("cut.saving.progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(job.part * 100)}
            className="absolute inset-x-0 bottom-0 h-1 bg-brass-ink/20"
          >
            <span
              className="block h-full bg-brass-ink transition-[width]"
              style={{ width: `${job.part * 100}%` }}
            />
          </span>
        )}
      </Button>
    </>
  );
}

/** Wide as it was recorded, or upright for a phone. */
export function ShapeChoice({
  upright,
  blocked,
  disabled = false,
  onChange,
}: {
  upright: boolean;
  /** Upright cuts have to wait. */
  blocked: boolean;
  disabled?: boolean;
  onChange: (upright: boolean) => void;
}) {
  const t = useT();
  return (
    <Choice
      label={t("cut.shape")}
      className="flex-nowrap"
      value={upright ? "upright" : "wide"}
      options={[
        {
          value: "wide",
          disabled,
          label: (
            <>
              <RectangleHorizontal className="size-4" aria-hidden />
              {t("cut.wide")}
            </>
          ),
        },
        {
          value: "upright",
          disabled: disabled || (blocked && !upright),
          label: (
            <>
              <RectangleVertical className="size-4" aria-hidden />
              {t("cut.upright")}
            </>
          ),
        },
      ]}
      onChange={(value) => onChange(value === "upright")}
    />
  );
}
