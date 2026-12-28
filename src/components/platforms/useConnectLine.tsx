import { useState, type ReactNode } from "react";
import { LogIn } from "lucide-react";
import {
  destinationAccount,
  quickConnectIsEnough,
} from "../../lib/connectAccount";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";
import { issueText, type TargetIssue } from "../../lib/validation";
import { Button } from "../ui";
import {
  connectLabel,
  LoginWaitNotice,
  offerChatBridge,
  PasteKey,
  useConnectAccount,
} from "./TargetConnect";

/**
 * What a destination lacks, in the shape of a row: a few words for its name, the button that solves
 * it for the end of the line, and what that button opens for below the line.
 */
export function useConnectLine(
  target: Target,
  issues: readonly TargetIssue[],
  {
    onDone,
    onFix,
  }: {
    onDone?: () => void;
    /** Opens the details of the destination; without it, the Platforms screen does. */
    onFix?: () => void;
  } = {},
): { lacks: string | null; action: ReactNode; panel: ReactNode } {
  const { t, locale } = useI18n();
  const requestNavigate = useStore((s) => s.requestNavigate);
  const [pasting, setPasting] = useState(false);
  const done = () => {
    setPasting(false);
    offerChatBridge(target.platformId, t, locale);
    onDone?.();
  };
  const link = useConnectAccount(target, done);
  if (issues.length === 0) return { lacks: null, action: null, panel: null };

  const openDetails =
    onFix ??
    (() => {
      useStore.setState({ targetFocus: target.id });
      requestNavigate("platforms");
    });
  const account = destinationAccount(target.platformId);
  if (!quickConnectIsEnough(account, issues, link.canLogin)) {
    return {
      lacks: issueText(
        issues.find((issue) => issue !== "noKey")!,
        t,
      ),
      action: (
        <Button variant="primary" size="sm" onClick={openDetails}>
          {t("connect.fix")}
        </Button>
      ),
      panel: null,
    };
  }

  // The platform gives the address along with the key, and the field here only takes the key.
  const needsAddress = issues.includes("noUrl");
  const paste = (
    <Button
      variant={link.canLogin ? "ghost" : "primary"}
      size="sm"
      aria-expanded={needsAddress ? undefined : pasting}
      onClick={needsAddress ? openDetails : () => setPasting(!pasting)}
    >
      {t("connect.paste")}
    </Button>
  );
  const waiting =
    link.phase === "login" && link.account?.state === "code"
      ? link.account
      : null;
  return {
    lacks: t(needsAddress ? "connect.noAccount" : "connect.noKey"),
    action: !link.canLogin ? (
      paste
    ) : (
      <>
        {link.phase === "login" ? (
          <Button variant="ghost" size="sm" onClick={link.cancel}>
            {t("components.connect.cancel")}
          </Button>
        ) : (
          !link.busy && paste
        )}
        <Button
          variant="primary"
          size="sm"
          loading={link.busy}
          onClick={link.connect}
        >
          {!link.busy && !link.signedIn && <LogIn className="size-4" />}
          {connectLabel(link, target.platformId, { t, locale })}
        </Button>
      </>
    ),
    panel:
      waiting || link.failure || pasting ? (
        <div className="flex flex-col gap-2">
          {waiting && <LoginWaitNotice account={waiting} />}
          {link.failure && (
            <p role="alert" className="text-sm font-semibold text-bad">
              {link.failure}
            </p>
          )}
          {pasting && (
            <div>
              <PasteKey
                target={target}
                primary={!link.canLogin}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- The streamer has just asked to paste here.
                autoFocus
                onDone={done}
              />
            </div>
          )}
        </div>
      ) : null,
  };
}
