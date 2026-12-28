import { useEffect, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { losingFrames, type FrameLoss } from "../../lib/frameLoss";
import { useI18n, type MessageKey } from "../../lib/i18n";
import {
  machineVerdict,
  markSkips,
  type MachineVerdict,
} from "../../lib/machine";
import { useStore } from "../../lib/store";
import { useNow } from "../../lib/useNow";
import { cn } from "../../lib/utils";

function useSkipping() {
  const [losses, setLosses] = useState<readonly FrameLoss[]>([]);
  useEffect(
    () =>
      useStore.subscribe(({ snapshot: { obs } }, { snapshot: before }) => {
        if (obs !== before.obs)
          setLosses((losses) => markSkips(losses, before.obs, obs, Date.now()));
      }),
    [],
  );
  return losingFrames(losses, useNow(losses.length > 0));
}

const VERDICT: Record<
  Exclude<MachineVerdict["level"], "strained" | "unknown">,
  MessageKey
> = {
  easy: "golive.pc.easy",
  coping: "golive.pc.coping",
  losing: "golive.pc.losing",
};

/** Whether the PC keeps up with the live, in words first and numbers after. */
export function Machine({ slim, big }: { slim: boolean; big: boolean }) {
  const { t, fmt } = useI18n();
  const cpu = useStore((s) => s.snapshot.cpu);
  const gpu = useStore((s) => s.snapshot.gpu);
  const memoryPct = useStore((s) => s.snapshot.memoryPct);
  const totalKbps = useStore((s) => s.totalKbps);
  const uploadMbps = useStore((s) => s.uploadMbps);
  const recording = useStore((s) => s.snapshot.recording);
  const { level, full } = machineVerdict({
    cpu,
    gpu,
    memoryPct,
    skipping: useSkipping(),
  });
  const trouble = level === "losing" || level === "strained";
  const load = [
    cpu !== undefined && `CPU ${fmt.num(Math.round(cpu))}%`,
    gpu !== undefined && `GPU ${fmt.num(Math.round(gpu))}%`,
  ].filter((text) => text !== false);
  const used = fmt.dec(totalKbps / 1000, 1);
  return (
    <div
      className={cn(
        "shrink-0 rounded-lg",
        trouble ? "bg-warn/12" : "bg-surface",
        big && "col-start-3 row-start-4 mt-3",
      )}
      title={load.join(" · ")}
    >
      <div
        className={cn(
          "flex items-center gap-x-4 whitespace-nowrap px-4 text-[13px] tabular-nums text-ink-muted",
          slim
            ? "min-h-11"
            : big
              ? "min-h-14 min-[1760px]:text-sm"
              : "min-h-12",
          big && trouble && "flex-col items-start justify-center",
        )}
      >
        {level !== "unknown" && (
          <span
            role="status"
            className={cn(
              "flex items-center gap-2 font-bold",
              trouble ? "text-warn" : "text-ok",
            )}
          >
            {trouble ? (
              <AlertTriangle className="size-4 shrink-0" />
            ) : (
              <Check className="size-4 shrink-0" strokeWidth={3} />
            )}
            {t(
              level === "strained"
                ? full === "cpu"
                  ? "golive.pc.cpu"
                  : "golive.pc.memory"
                : VERDICT[level],
            )}
          </span>
        )}
        {trouble ? (
          <span
            className={cn(
              "min-w-0",
              big ? "pl-6 whitespace-normal" : "truncate",
            )}
          >
            {t("golive.pc.advice")}
          </span>
        ) : (
          // What does not fit wraps to a second line, out of sight, starting with the leftmost. The
          // empty item ahead lets even the last one go, instead of losing its first digit.
          <span
            className={cn(
              "flex min-w-0 flex-1 flex-row-reverse flex-wrap gap-x-4 overflow-hidden before:-ml-4 before:content-['']",
              slim ? "h-11 leading-11" : "h-12 leading-12",
            )}
          >
            {recording && (
              <span className="flex items-center gap-1.5 font-semibold text-ink">
                <span aria-hidden className="size-2 rounded-full bg-live" />
                {t("golive.pc.recording")}
              </span>
            )}
            {totalKbps > 0 && (
              <span>
                {uploadMbps === null
                  ? fmt.bitrate(totalKbps)
                  : t("golive.pc.upload", {
                      used,
                      have: fmt.num(uploadMbps),
                    })}
              </span>
            )}
            <span className="flex gap-x-4">
              {load.map((text) => (
                <span key={text.slice(0, 3)}>{text}</span>
              ))}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
