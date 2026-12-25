import { Check, ExternalLink, Hand } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  QuickConnect,
  useCanLogin,
} from "../../components/platforms/TargetConnect";
import { Button, PlatformGlyph } from "../../components/ui";
import { bold, useT, type MessageKey } from "../../lib/i18n";
import { comesWithAccount } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { Target } from "../../lib/types";
import { useReadinessContext } from "../../lib/useReadiness";
import { openExternal } from "../../lib/utils";
import { useAccountAction } from "../../screens/chat/useAccountAction";
import type { DestinationUi, GuideProps } from "../destinationUi";

// Instagram has no stable link to its producer page: a visitor without access lands on an error.
const openInstagram = () => void openExternal("https://www.instagram.com/");

function Step({
  n,
  title,
  detail,
  children,
}: {
  n: number;
  title: MessageKey;
  detail?: MessageKey;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="grid size-7 shrink-0 place-items-center rounded-md bg-brass font-display text-sm font-extrabold text-brass-ink"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm text-ink">{bold(t, title)}</p>
        {detail && <p className="text-xs text-ink-muted">{t(detail)}</p>}
        {children && (
          <div className="mt-2.5 flex flex-col gap-3">{children}</div>
        )}
      </div>
    </li>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-4 rounded-lg bg-surface-2 p-4">
      <PlatformGlyph id="instagram" size={44} />
      {children}
    </div>
  );
}

function ConnectCard({
  target,
  onPaste,
}: {
  target: Target;
  onPaste: () => void;
}) {
  const t = useT();
  return (
    <Card>
      <div className="min-w-0 flex-1">
        <h4 className="font-display text-lg font-extrabold leading-tight">
          {t("platforms.instagram.connect.title")}
        </h4>
        <p className="mb-3 mt-1 text-sm text-ink-muted">
          {t("platforms.instagram.connect.needs")}
        </p>
        <QuickConnect target={target} size="md" onPaste={onPaste} />
      </div>
    </Card>
  );
}

function ConnectedCard() {
  const t = useT();
  const username = useStore((s) => s.chatLogin.instagram.login);
  const accountLogout = useStore((s) => s.accountLogout);
  const { busy, run } = useAccountAction();
  const signOut = async () => {
    const { remoteRevoke } = await accountLogout("instagram");
    if (remoteRevoke === "unconfirmed")
      toast.info(
        t("chat.loginrow.signout.unconfirmed", { label: "Instagram" }),
      );
  };
  return (
    <Card>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {username && (
            <span className="truncate font-display text-lg font-extrabold leading-tight">
              @{username}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-sm font-bold text-ok">
            <Check className="size-4" strokeWidth={3} aria-hidden />
            {t("platforms.instagram.connected")}
          </span>
        </p>
        <p className="mt-1 text-sm text-ink">
          {bold(t, "platforms.instagram.connected.joins")}
        </p>
        <p className="text-sm text-ink-muted">
          {t("platforms.instagram.connected.limit")}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        loading={busy}
        disabled={busy}
        onClick={() => void run(signOut)}
      >
        {t("chat.loginrow.signout")}
      </Button>
    </Card>
  );
}

function Guide({ target, pasting, onPaste, children }: GuideProps) {
  const canLogin = useCanLogin(target.platformId);
  const signedIn = useStore((s) => s.chatLogin.instagram.state === "connected");
  const targets = useStore((s) => s.config!.targets);
  const ctx = useReadinessContext();
  const on = targets.map((t) =>
    t.id === target.id ? { ...t, enabled: true } : t,
  );
  if (comesWithAccount(target, on, ctx)) return <ConnectedCard />;
  const offer = canLogin && !signedIn;
  return (
    <div className="flex flex-col gap-5">
      {offer && <ConnectCard target={target} onPaste={onPaste} />}
      {(!offer || pasting) && <KeySteps>{children}</KeySteps>}
    </div>
  );
}

function KeySteps({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-56 flex-1 text-sm font-semibold text-ink">
          {t("core.platform.instagram.note")}
        </p>
        <Button variant="outline" size="sm" onClick={openInstagram}>
          <ExternalLink className="size-4" aria-hidden />
          {t("platforms.instagram.open")}
        </Button>
      </div>
      <ol className="flex flex-col gap-3.5">
        <Step n={1} title="platforms.instagram.step.create" />
        <Step
          n={2}
          title="platforms.instagram.step.public"
          detail="platforms.instagram.step.public.detail"
        />
        <Step
          n={3}
          title="platforms.instagram.step.paste"
          detail="platforms.instagram.step.paste.detail"
        >
          {children}
        </Step>
        <Step
          n={4}
          title="platforms.instagram.step.goLive"
          detail="platforms.instagram.step.goLive.detail"
        />
      </ol>
    </div>
  );
}

// Kept per live, so leaving the screen does not bring back a step already done.
const pressed = new Set<string>();

function OnAirStep({ targetId }: { targetId: string }) {
  const t = useT();
  const startedAt = useStore((s) => s.snapshot.startedAt);
  const id = `${startedAt}:${targetId}`;
  const [, setDone] = useState(false);
  if (pressed.has(id))
    return (
      <p className="mt-1 text-xs text-ink-muted">
        {bold(t, "golive.instagram.endThere")}
      </p>
    );
  return (
    <div
      role="status"
      className="mt-1.5 rounded-md border border-warn/40 bg-warn/10 px-3 py-2"
    >
      <p className="flex items-start gap-2 text-sm text-ink">
        <Hand className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
        <span>{bold(t, "golive.instagram.pressGoLive")}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="primary" size="sm" onClick={openInstagram}>
          <ExternalLink className="size-4" aria-hidden />
          {t("platforms.instagram.open")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            pressed.add(id);
            setDone(true);
          }}
        >
          {t("golive.instagram.pressed")}
        </Button>
      </div>
    </div>
  );
}

export const instagramUi: DestinationUi = { Guide, OnAirStep };
