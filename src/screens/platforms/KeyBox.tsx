import { useEffect, useRef, useState } from "react";
import { Check, Pencil } from "lucide-react";
import { SignOut } from "../../components/platforms/SignOut";
import {
  offerChatBridge,
  PasteKey,
  QuickConnect,
} from "../../components/platforms/TargetConnect";
import { Button } from "../../components/ui";
import { connectAction, destinationAccount } from "../../lib/connectAccount";
import { useI18n, useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { Target } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import { accountProvider } from "../../platforms";
import { Ask } from "./Ask";

const BOX =
  "flex min-h-[52px] items-center gap-2 rounded-md bg-surface-2 py-1.5 pl-4 pr-2";

/** The key of a platform: guarded, about to be swapped or deleted, or still missing. */
export function KeyBox({
  target,
  signIn = true,
  focused,
}: {
  target: Target;
  /** False where something around it already offers the account. */
  signIn?: boolean;
  /** The streamer came for the key, so its field is open and takes the keyboard. */
  focused: boolean;
}) {
  const { t, locale } = useI18n();
  const clearKey = useStore((s) => s.clearKey);
  const [step, setStep] = useState<"swap" | "delete" | null>(
    focused && target.hasKey ? "swap" : null,
  );
  // What has just ended here, which tells where the keyboard goes.
  const [ended, setEnded] = useState<"swap" | "delete" | "save" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const saved = useRef<HTMLDivElement>(null);
  const again = useCanFetchKey(target);
  const end = (what: NonNullable<typeof ended>) => {
    setEnded(what);
    setStep(null);
  };
  useEffect(() => {
    // A sign-in ends on its own time, when the streamer may be typing somewhere else.
    if (ended === "save" && !step && document.activeElement === document.body)
      saved.current?.focus({ preventScroll: true });
  }, [ended, step]);
  const remove = async () => {
    setDeleting(true);
    try {
      await clearKey(target.id);
      end("delete");
    } catch (error) {
      toast.error(t("platforms.key.removeFailed", { err: errMsg(error) }));
    } finally {
      setDeleting(false);
    }
  };

  if (step === "delete" && target.hasKey)
    return (
      <Ask
        question={t(
          again
            ? "platforms.key.delete.askAccount"
            : "platforms.key.delete.ask",
        )}
        yes={t("platforms.key.delete.yes")}
        no={t("platforms.key.delete.no")}
        busy={deleting}
        onYes={() => void remove()}
        onNo={() => end("delete")}
      />
    );
  if (step === "swap" || !target.hasKey) {
    const field = {
      target,
      autoFocus: focused || step === "swap" || ended === "delete",
      onCancel: target.hasKey ? () => end("swap") : undefined,
    };
    return signIn ? (
      <QuickConnect
        {...field}
        withField={focused}
        size="md"
        onDone={() => end("save")}
      />
    ) : (
      <div>
        <PasteKey
          {...field}
          onDone={() => {
            offerChatBridge(target.platformId, t, locale);
            end("save");
          }}
        />
      </div>
    );
  }
  return (
    <div ref={saved} tabIndex={-1} className={cn(BOX, "outline-none")}>
      <Check className="size-4 shrink-0 text-ok" strokeWidth={3} aria-hidden />
      <span className="min-w-0 flex-1 text-sm font-semibold">
        {t("platforms.key.saved")}
      </span>
      <Button
        variant="ghost"
        size="sm"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- Gives the keyboard back to the button that asked.
        autoFocus={ended === "delete"}
        onClick={() => setStep("delete")}
      >
        {t("platforms.key.delete")}
      </Button>
      <Button
        size="sm"
        className="bg-surface-3"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- Gives the keyboard back to the button that opened the field.
        autoFocus={ended === "swap"}
        onClick={() => setStep("swap")}
      >
        <Pencil className="size-3.5" /> {t("platforms.key.change")}
      </Button>
    </div>
  );
}

/** Whether the account signed in here can bring the key back later. */
function useCanFetchKey({ platformId }: Target): boolean {
  const account = destinationAccount(platformId);
  const login = useStore((s) => (account ? s.chatLogin[account] : null));
  return (
    !!account &&
    accountProvider(account)?.connect === "fetch-key" &&
    connectAction(account, login) === "finish"
  );
}

/** An account that opens each live, so there is no key to keep. */
export function AccountBox({
  target,
  onUseKey,
}: {
  target: Target;
  onUseKey: () => void;
}) {
  const t = useT();
  const account = destinationAccount(target.platformId)!;
  const login = useStore((s) => s.chatLogin[account].login);
  const setSettings = useStore((s) => s.setSettings);
  const setting = accountProvider(account)?.autoBroadcastSetting;
  return (
    <div className={BOX}>
      <Check className="size-4 shrink-0 text-ok" strokeWidth={3} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
        {login
          ? t("platforms.account.named", { login })
          : t("platforms.account.on")}
      </span>
      {setting && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onUseKey();
            setSettings({ [setting]: false });
          }}
        >
          {t("platforms.account.useKey")}
        </Button>
      )}
      <SignOut account={account} />
    </div>
  );
}
