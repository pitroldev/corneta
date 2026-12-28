import type { ReactNode } from "react";
import {
  MonitorOff,
  Pause,
  Snowflake,
  Volume2,
  VolumeX,
  Wifi,
} from "lucide-react";
import { useI18n, useT } from "../lib/i18n";
import {
  canLowerBitrate,
  PROTECTION_GROUPS,
  protectionsOn,
  type ProtectionId,
} from "../lib/protections";
import { protectionLine } from "../lib/settingsLines";
import { useStore } from "../lib/store";
import { useSource } from "../lib/useSource";
import { cn } from "../lib/utils";
import { Toggle } from "./ui";

const ICON: Record<ProtectionId, typeof Pause> = {
  brb: Pause,
  bitrate: Wifi,
  loudness: Volume2,
  blackScreen: MonitorOff,
  frozen: Snowflake,
  silent: VolumeX,
};

/** "2 on", said the same way on every screen. */
export function useProtectionCount(): { on: number; label: string } {
  const { t, tp } = useI18n();
  const on = useStore((s) => (s.config ? protectionsOn(s.config.settings) : 0));
  return {
    on,
    label: on ? tp("protections.count", on) : t("protections.none"),
  };
}

export function ProtectionList({
  extra,
}: {
  /** The button of its own a protection has beside its switch. */
  extra?: Partial<Record<ProtectionId, ReactNode>>;
}) {
  const t = useT();
  const config = useStore((s) => s.config);
  const setSettings = useStore((s) => s.setSettings);
  const source = useSource();
  if (!config) return null;
  const { settings } = config;
  const canLower = canLowerBitrate(config, source);
  return (
    <div className="flex flex-col gap-5">
      {PROTECTION_GROUPS.map((group) => (
        <section key={group.title}>
          <h4 className="display text-base">{t(group.title)}</h4>
          <ul className="divide-y divide-border-soft">
            {group.items.map((item) => {
              const Icon = ICON[item.id];
              const on = settings[item.setting];
              const name = t(item.name);
              return (
                <li key={item.id} data-setting-row className="py-2.5">
                  <div className="flex items-center gap-3">
                    <Icon
                      aria-hidden
                      className={cn(
                        "size-5 shrink-0",
                        on ? "text-ok" : "text-ink-faint",
                      )}
                      strokeWidth={2.3}
                    />
                    <div className="min-w-0 flex-1">
                      <span
                        id={protectionLine(item.id)}
                        tabIndex={-1}
                        className="text-[15px] font-bold outline-none"
                      >
                        {name}
                      </span>
                      <p className="text-[13px] leading-snug text-ink-muted">
                        {t(item.desc)}
                        {item.caveat && ` ${t(item.caveat)}`}
                      </p>
                      {item.id === "bitrate" && on && !canLower && (
                        <p className="mt-0.5 text-[13px] leading-snug text-warn">
                          {t("protections.bitrate.nothingToLower")}
                        </p>
                      )}
                    </div>
                    {extra?.[item.id]}
                    <Toggle
                      checked={on}
                      onChange={(value) =>
                        setSettings({ [item.setting]: value })
                      }
                      label={name}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
