import type { ComponentType, ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  Plug,
  RefreshCw,
  Shield,
  Wifi,
} from "lucide-react";
import { Popup, MenuItem, type PopupTrigger } from "../../components/Popup";
import { useProtectionCount } from "../../components/Protections";
import { Button } from "../../components/ui";
import { useObsFix } from "../../components/useObsFix";
import { encoderLabel } from "../../lib/encoder";
import { useI18n, type MessageKey } from "../../lib/i18n";
import { obsQuiet, type ObsNeed } from "../../lib/obsNeed";
import { PROTECTIONS } from "../../lib/protections";
import { useStore } from "../../lib/store";
import { useEncoder } from "../../lib/useEncoder";
import { cn } from "../../lib/utils";
import { useUpload } from "./useUpload";

type Tone = "ok" | "warn" | "quiet" | "busy";

function Segment({
  icon: Icon,
  name,
  value,
  tone,
  slim,
  open,
  trigger,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  name: string;
  value: string;
  tone: Tone;
  slim: boolean;
  open: boolean;
  trigger: PopupTrigger;
}) {
  const warn = tone === "warn";
  return (
    <button
      type="button"
      {...trigger}
      title={value}
      className={cn(
        "flex w-full min-w-0 items-center gap-2.5 px-4 text-left text-[15px] transition-colors hover:bg-surface-2",
        slim ? "h-12" : "h-14",
        warn && "bg-warn/10",
        open && "bg-surface-2",
      )}
    >
      <Icon
        className={cn(
          "size-[18px] shrink-0",
          warn ? "text-warn" : "text-ink-faint",
        )}
        strokeWidth={2.2}
      />
      <span className="shrink-0 text-ink-muted">{name}</span>
      <span className={cn("truncate font-bold", warn && "text-warn")}>
        {value}
      </span>
      <span className="ml-auto shrink-0">
        {warn ? (
          <AlertTriangle className="size-4 text-warn" />
        ) : tone === "ok" ? (
          <Check className="size-4 text-ok" strokeWidth={3} />
        ) : (
          tone === "busy" && (
            <Loader2 className="size-4 animate-spin text-ink-faint" />
          )
        )}
      </span>
    </button>
  );
}

function Details({
  children,
  actions,
}: {
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="text-pretty text-sm text-ink-muted">{children}</div>
      <div className="flex flex-wrap items-center gap-1.5">{actions}</div>
    </div>
  );
}

const OBS_TONE: Partial<Record<ObsNeed, Tone>> = {
  checking: "busy",
  ok: "ok",
  // Corneta opens it by itself, so there is nothing to worry about.
  opens: "quiet",
};

const OBS_IS: Record<ObsNeed, MessageKey> = {
  checking: "golive.obs.is.checking",
  ok: "golive.obs.is.ok",
  opens: "golive.obs.is.closed",
  open: "golive.obs.is.closed",
  install: "golive.obs.is.missing",
  point: "golive.obs.is.elsewhere",
  password: "golive.obs.is.password",
  remote: "golive.obs.is.silent",
  retry: "golive.obs.is.silent",
  paste: "golive.obs.is.unset",
};

/** The three things a live depends on besides the platforms; what each one is shows on demand. */
export function Strip({
  need,
  slim,
  locked,
  testing,
  onTest,
  onSetup,
}: {
  need: ObsNeed;
  slim: boolean;
  /** Measuring the internet would take it away from the live or rehearsal that is starting. */
  locked: boolean;
  testing: boolean;
  onTest: () => void;
  onSetup: () => void;
}) {
  const { t, fmt } = useI18n();
  const { app, name } = useEncoder();
  const obs = useStore((s) => s.obs);
  const settings = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const openSettingsTopic = useStore((s) => s.openSettingsTopic);
  const { need: uses, have, fit } = useUpload();
  const protections = useProtectionCount();
  const fix = useObsFix(need, onSetup);

  const picture =
    obs && obs !== "loading" && obs.reachable && obs.width
      ? t("golive.obs.picture", {
          size: `${obs.width}×${obs.height}`,
          fps: Math.round(obs.fps),
        })
      : null;
  const openSettings = (topic: "obs" | "protections") => {
    openSettingsTopic(topic);
    requestNavigate("settings");
  };
  const amounts = { have: fmt.num(have ?? 0), need: fmt.dec(uses, 1) };

  return (
    <div className="grid shrink-0 grid-cols-[repeat(3,auto)] divide-x divide-border-soft rounded-lg bg-surface [&>:first-child]:rounded-l-lg [&>:last-child]:rounded-r-lg">
      <Popup
        label={encoderLabel(app, t)}
        align="start"
        trigger={(props, open) => (
          <Segment
            icon={Plug}
            name={encoderLabel(app, t)}
            value={t(OBS_IS[need])}
            tone={OBS_TONE[need] ?? "warn"}
            slim={slim}
            open={open}
            trigger={props}
          />
        )}
      >
        {(close) => (
          <Details
            actions={
              <>
                {fix.action && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={fix.busy}
                    onClick={() => {
                      close();
                      fix.action!.run();
                    }}
                  >
                    {fix.action.label}
                  </Button>
                )}
                <Button
                  variant={fix.action ? "ghost" : "subtle"}
                  size="sm"
                  onClick={() => {
                    close();
                    openSettings("obs");
                  }}
                >
                  {t("golive.obs.adjust", { app: name })}
                </Button>
              </>
            }
          >
            {obsQuiet(need) ? (picture ?? t("golive.obs.byHand")) : fix.why}
          </Details>
        )}
      </Popup>
      <Popup
        label={t("golive.internet")}
        align="start"
        trigger={(props, open) => (
          <Segment
            icon={Wifi}
            name={t("golive.internet")}
            value={t(
              testing
                ? "golive.internet.is.testing"
                : fit === "ok"
                  ? "golive.internet.is.ok"
                  : fit === "warn"
                    ? "golive.internet.is.tight"
                    : fit === "bad"
                      ? "golive.internet.is.short"
                      : "golive.internet.is.unknown",
            )}
            tone={
              testing
                ? "busy"
                : fit === "ok"
                  ? "ok"
                  : fit === "unknown"
                    ? "quiet"
                    : "warn"
            }
            slim={slim}
            open={open}
            trigger={props}
          />
        )}
      >
        {(close) => (
          <Details
            actions={
              <>
                <Button
                  variant={have === null ? "primary" : "subtle"}
                  size="sm"
                  loading={testing}
                  disabled={locked}
                  onClick={onTest}
                >
                  {!testing && <RefreshCw className="size-4" />}
                  {t(
                    have === null
                      ? "golive.internet.measure"
                      : "golive.internet.again",
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    close();
                    requestNavigate("encoding");
                  }}
                >
                  {t("golive.internet.quality")}
                </Button>
              </>
            }
          >
            {t(
              have === null ? "golive.internet.uses" : "golive.internet.room",
              amounts,
            )}
          </Details>
        )}
      </Popup>
      <Popup
        menu
        label={t("protections.title")}
        className="w-72"
        trigger={(props, open) => (
          <Segment
            icon={Shield}
            name={t("protections.title")}
            value={protections.label}
            tone={protections.on > 0 ? "ok" : "quiet"}
            slim={slim}
            open={open}
            trigger={props}
          />
        )}
      >
        {PROTECTIONS.map((item) => (
          <MenuItem
            key={item.id}
            checked={settings[item.setting]}
            onClick={() =>
              setSettings({ [item.setting]: !settings[item.setting] })
            }
          >
            {t(item.name)}
          </MenuItem>
        ))}
        <MenuItem
          className="mt-1 text-ink-muted"
          onClick={() => openSettings("protections")}
        >
          {t("golive.protections.more")}
        </MenuItem>
      </Popup>
    </div>
  );
}
