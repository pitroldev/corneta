import { useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  FileText,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { Button, CopyField, IconButton } from "../../components/ui";
import { api } from "../../lib/api";
import {
  engineErrorCause,
  engineErrorTitle,
  engineErrorWhy,
} from "../../lib/engineError";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { isUuid } from "../../lib/telemetry-schema";
import { useEncoder } from "../../lib/useEncoder";
import { cn } from "../../lib/utils";
import { droppedText } from "./droppedText";
import type { Dropped } from "./useDroppedLive";
import type { GoLive } from "./useGoLive";

/** What went wrong, where GO LIVE was, with the button that solves it. */
export function ErrorBar({
  live,
  still,
  onSetup,
}: {
  live: GoLive;
  still: Dropped;
  onSetup: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const { app, name } = useEncoder();
  const refusal = useStore((s) => s.refusal);
  const fell = useStore((s) => s.snapshot.dropped ?? false) && !refusal;
  const code = useStore((s) => s.snapshot.errorCode);
  const engineSays = useStore((s) => s.snapshot.message);
  const errorId = useStore((s) => s.snapshot.errorId);
  const operationId = useStore((s) => s.lastOperationId);
  const closeError = useStore((s) => s.closeError);
  const [more, setMore] = useState(false);

  const cause = refusal ? "generic" : engineErrorCause(code);
  const reason = refusal ?? engineSays ?? t("golive.error.body");
  const why = engineErrorWhy(cause, fell);
  // Its broadcast is still open, so going back to it comes before starting another.
  const open = cause === "port" ? null : still.dropped;
  const busy = still.ending;
  return (
    <div
      role="alert"
      data-live-bar
      className="rounded-lg border-2 border-bad/60 bg-surface p-4 pop"
    >
      <div className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-bad/15 text-bad">
          <AlertTriangle className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[19px] font-extrabold leading-tight">
            {t(engineErrorTitle(fell))}
          </p>
          <p
            data-selectable
            className="mt-1 text-pretty text-sm text-ink-muted"
          >
            {open ? droppedText(open, i18n) : why ? t(why) : reason}
          </p>
        </div>
        {cause === "port" ? (
          <Button
            variant="primary"
            className="h-12 px-5 text-base"
            onClick={live.movePortAndGo}
          >
            {t(
              app === "obs"
                ? "golive.error.port.cta"
                : "golive.error.port.cta.byHand",
            )}
          </Button>
        ) : (
          <Button
            variant={open ? "tomato" : "primary"}
            className="h-12 px-5 text-base"
            disabled={busy}
            onClick={() => live.go(open ? true : undefined)}
          >
            {open ? (
              <RotateCcw className="size-5" />
            ) : (
              <RefreshCw className="size-5" />
            )}
            {t(open ? "golive.dropped.back" : "golive.error.retry")}
          </Button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1 pl-12">
        {cause === "port" && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => live.go()}
          >
            <RefreshCw className="size-4" /> {t("golive.error.port.closed")}
          </Button>
        )}
        {open && (
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => live.go(false)}
            >
              {t("golive.dropped.another")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              loading={still.ending}
              disabled={busy}
              onClick={() => void still.end()}
            >
              {t("golive.dropped.end")}
            </Button>
          </>
        )}
        {cause === "generic" && !open && (
          <Button variant="ghost" size="sm" onClick={onSetup}>
            {t("golive.obs.setup", { app: name })}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {t("golive.error.what")}
          <ChevronDown
            className={cn("size-4 transition-transform", more && "rotate-180")}
          />
        </Button>
        <IconButton
          label={t("golive.bar.dismiss.aria")}
          onClick={closeError}
          className="-mr-1 ml-auto size-8"
        >
          <X className="size-4" />
        </IconButton>
      </div>
      {more && (
        <div className="mt-2 flex flex-col items-start gap-2 pl-[60px] text-[13px] text-ink-muted">
          {(why || open) && <p data-selectable>{reason}</p>}
          <p>{t("golive.error.help.body")}</p>
          {operationId && (
            <CopyField
              label={t("golive.error.operationId")}
              value={operationId}
              mono
            />
          )}
          {isUuid(errorId) && (
            <CopyField label={t("golive.error.errorId")} value={errorId} mono />
          )}
          <Button
            variant="subtle"
            size="sm"
            onClick={() => void api.openLogsDir()}
          >
            <FileText className="size-4" /> {t("golive.error.logs")}
          </Button>
        </div>
      )}
    </div>
  );
}
