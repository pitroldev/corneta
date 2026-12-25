import type { ReactNode } from "react";
import { m } from "framer-motion";
import { AlertTriangle, type LucideIcon } from "lucide-react";
import { cn } from "../lib/utils";

const TONES = {
  bad: { card: "border-bad/40 bg-bad/10", text: "text-bad" },
  warn: { card: "border-warn/40 bg-warn/10", text: "text-warn" },
  brass: { card: "border-brass/50 bg-brass/10", text: "text-brass" },
  ok: { card: "border-ok/40 bg-ok/10", text: "text-ok" },
};

export function AlertCard({
  tone,
  icon: Icon = AlertTriangle,
  title,
  body,
  children,
}: {
  tone: keyof typeof TONES;
  icon?: LucideIcon;
  title: string;
  body: ReactNode;
  children?: ReactNode;
}) {
  const { card, text } = TONES[tone];
  return (
    <m.div
      role={tone === "bad" || tone === "warn" ? "alert" : "status"}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("rounded-lg border-2 p-5", card)}
    >
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-0.5 size-5 shrink-0", text)} />
        <div className="min-w-0 flex-1">
          <div className={cn("font-display font-bold", text)}>{title}</div>
          <div className="text-sm text-ink-muted">{body}</div>
        </div>
      </div>
      {children && (
        <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>
      )}
    </m.div>
  );
}
