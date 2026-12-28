import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ClipboardPaste, ExternalLink, Loader2, LogIn } from "lucide-react";
import { useStore } from "../../lib/store";
import type { LoginState } from "../../lib/store/types";
import { PLATFORMS, platformName } from "../../lib/platforms";
import { toast } from "../../lib/toast";
import { cn, errMsg, openExternal, uid } from "../../lib/utils";
import { signInHelpsNow } from "../../lib/liveTargets";
import { sanitizeStreamKey, type TargetIssue } from "../../lib/validation";
import { useI18n, useT, type I18n, type Locale } from "../../lib/i18n";
import type { PlatformId, Target } from "../../lib/types";
import {
  connectAction,
  finishConnect,
  destinationAccount,
  loginOutcome,
  quickConnectIsEnough,
  startLogin,
  type AccountPlatform,
} from "../../lib/connectAccount";
import { Button, Input } from "../ui";
import { CHAT_PROVIDERS, accountProvider } from "../../platforms";
import { useLoginReady } from "../../platforms/ui";

/** Whether signing in is a way to connect this destination; without it, only its key is. */
export function useCanLogin(target: Target): boolean {
  const ready = useLoginReady();
  const account = destinationAccount(target.platformId);
  const helps = useStore((s) =>
    signInHelpsNow(target, s.targetsSignature, s.config!.targets),
  );
  return !!account && ready[account] && helps;
}

/** Tells whether the quick connect is all a listed destination needs. */
export function useQuickConnectCheck(): (
  target: Target,
  issues: readonly TargetIssue[],
) => boolean {
  const ready = useLoginReady();
  const logins = useStore((s) => s.chatLogin);
  return (target, issues) => {
    const account = destinationAccount(target.platformId);
    const { config, targetsSignature } = useStore.getState();
    const canLogin =
      !!account &&
      ready[account] &&
      logins[account].state !== "connected" &&
      signInHelpsNow(target, targetsSignature, config!.targets);
    return quickConnectIsEnough(account, issues, canLogin);
  };
}

/** "Entrar com a Twitch": the label keeps the Portuguese article next to the platform name. */
export function loginLabel(
  platformId: PlatformId,
  t: I18n["t"],
  locale: Locale,
): string {
  // Portuguese platform names take gendered prepositions; English uses the catalog name.
  const name = platformName(platformId, t);
  const account = destinationAccount(platformId);
  const pt = account && accountProvider(account)?.pt.with;
  return t("components.connect.login", {
    platform: locale === "pt-BR" && pt ? pt : name,
  });
}

type ConnectPhase = "idle" | "login" | "fetching";

/**
 * Signs in and finishes the platform's setup in one action: Twitch and Kick fetch the stream key,
 * YouTube and Instagram open each live. A login that is already connected skips the browser.
 */
export function useConnectAccount(target: Target, onDone?: () => void) {
  const { t } = useI18n();
  const platform = destinationAccount(target.platformId);
  const account = useStore((s) => (platform ? s.chatLogin[platform] : null));
  const canLogin = useCanLogin(target);
  const [phase, setPhase] = useState<ConnectPhase>("idle");
  const [failure, setFailure] = useState("");
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const finish = async (platform: AccountPlatform) => {
    const st = useStore.getState();
    setPhase("fetching");
    try {
      const result = await finishConnect(platform, target.id, {
        settings: st.config?.settings,
        setSettings: st.setSettings,
        fetchStreamKey: st.fetchStreamKey,
      });
      toast.success(
        result.kind === "autoBroadcast"
          ? t("components.connect.autoReady", {
              platform: accountProvider(platform)!.name,
            })
          : result.login
            ? t("platforms.key.fetchedToast", { login: result.login })
            : t("platforms.key.fetchedToastAccount"),
      );
      setPhase("idle");
      onDoneRef.current?.();
    } catch (e) {
      setPhase("idle");
      toast.error(errMsg(e));
    }
  };

  const login = async (platform: AccountPlatform) => {
    setFailure("");
    setPhase("login");
    try {
      await startLogin(platform, useStore.getState());
    } catch (e) {
      setPhase("idle");
      toast.error(errMsg(e));
    }
  };

  const connect = () => {
    if (!platform || phase !== "idle") return;
    if (connectAction(platform, account) === "finish") void finish(platform);
    else void login(platform);
  };

  const accountState = account?.state;
  useEffect(() => {
    if (phaseRef.current !== "login" || !platform) return;
    const outcome = loginOutcome(accountState);
    if (outcome === "finish") void finish(platform);
    else if (outcome === "cancel") {
      setPhase("idle");
      setFailure((accountState === "error" && account?.message) || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountState]);

  return {
    canLogin: canLogin && !!platform,
    /** The account is in already, so pressing the button finishes at once. */
    signedIn: !!platform && connectAction(platform, account) === "finish",
    /** Signing in lets the account open each live instead of reading a key. */
    autoBroadcast:
      !!platform && accountProvider(platform)?.connect === "auto-broadcast",
    account,
    /** Why the last sign-in from here did not work. */
    failure,
    phase,
    busy: phase !== "idle",
    connect,
    cancel: () => setPhase("idle"),
  };
}

/** What its button says: the step under way, or what pressing it does. */
export function connectLabel(
  link: ReturnType<typeof useConnectAccount>,
  platformId: PlatformId,
  { t, locale }: Pick<I18n, "t" | "locale">,
): string {
  const platform = platformName(platformId, t);
  if (link.phase === "login") return t("components.connect.waiting");
  if (link.phase === "fetching")
    return link.autoBroadcast
      ? t("components.connect.turningOnAuto", { platform })
      : t("components.connect.fetching");
  if (!link.signedIn) return loginLabel(platformId, t, locale);
  return link.autoBroadcast
    ? t("connect.auto", { platform })
    : t("connect.fetch");
}

/** Browser or device-code hint shown while a login waits for the user to authorize. */
export function LoginWaitNotice({
  account,
  className,
}: {
  account: LoginState;
  className?: string;
}) {
  const t = useT();
  const url = account.verifyUriComplete || account.verifyUri;
  return (
    <m.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-md bg-brass/10 px-3 py-2 text-xs text-ink-muted ring-1 ring-brass/25",
        className,
      )}
      role="status"
    >
      <Loader2 className="size-3.5 shrink-0 animate-spin text-brass" />
      <span className="min-w-0 flex-1">
        {account.userCode && !account.verifyUriComplete
          ? t("components.connect.waitCode")
          : t("components.connect.waitBrowser")}
      </span>
      {account.userCode && (
        <span
          data-selectable
          className="select-all rounded-sm bg-brass px-2 py-0.5 font-mono text-sm font-extrabold tracking-widest text-brass-ink"
        >
          {account.userCode}
        </span>
      )}
      {url && (
        <button
          type="button"
          onClick={() => void openExternal(url)}
          className="flex items-center gap-1 font-bold text-brass hover:underline"
        >
          <ExternalLink className="size-3" />{" "}
          {t("chat.loginrow.browser.openAgain")}
        </button>
      )}
    </m.div>
  );
}

/** Saves a pasted key; returns whether it was stored. */
export function useSaveKey(target: Target) {
  const t = useT();
  const setKey = useStore((s) => s.setKey);
  return async (raw: string): Promise<boolean> => {
    try {
      const { key, strippedUrl } = sanitizeStreamKey(raw, target.ingestUrl);
      if (!key) {
        if (strippedUrl) toast.error(t("platforms.key.pastedUrlOnly"));
        return false;
      }
      await setKey(target.id, key);
      if (strippedUrl) toast.info(t("platforms.key.strippedUrl"));
      toast.success(t("platforms.key.savedToast"));
      return true;
    } catch (e) {
      toast.error(t("platforms.key.saveFailed", { err: String(e) }));
      return false;
    }
  };
}

/** The field for a key, with the way to the page that shows it. */
export function PasteKey({
  target,
  primary = true,
  autoFocus = false,
  onDone,
  onCancel,
}: {
  target: Target;
  /** False next to a sign-in, which is the easier way. */
  primary?: boolean;
  autoFocus?: boolean;
  onDone: () => void;
  /** Leaves the key as it was. */
  onCancel?: () => void;
}) {
  const t = useT();
  const saveKey = useSaveKey(target);
  const keyUrl = PLATFORMS[target.platformId]?.keyUrl;
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async (raw = value) => {
    if (!raw.trim() || saving) return;
    setSaving(true);
    const saved = await saveKey(raw);
    setSaving(false);
    if (!saved) return;
    setValue("");
    onDone();
  };
  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) await save(clip);
    } catch {
      /* Clipboard access may be denied; typing the key remains available. */
    }
  };
  return (
    <>
      <div className="flex items-center gap-2">
        <Input
          type="password"
          // eslint-disable-next-line jsx-a11y/no-autofocus -- Only for a field the user has just opened.
          autoFocus={autoFocus}
          aria-label={t("platforms.key.placeholder")}
          placeholder={t("components.connect.pastePlaceholder")}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void save();
            if (e.key === "Escape") onCancel?.();
          }}
        />
        <Button
          variant={primary ? "primary" : "subtle"}
          disabled={!value.trim() || saving}
          loading={saving}
          onClick={() => void save()}
        >
          {t("platforms.key.save")}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {t("components.connect.cancel")}
          </Button>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {keyUrl && (
          <button
            type="button"
            onClick={() => void openExternal(keyUrl)}
            className="flex items-center gap-1 text-xs font-semibold text-brass hover:underline"
          >
            {t("components.connect.whereKey")}{" "}
            <ExternalLink className="size-3" />
          </button>
        )}
        <button
          type="button"
          onClick={() => void pasteFromClipboard()}
          title={t("platforms.key.pasteSaveTitle")}
          className="ml-auto flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
        >
          <ClipboardPaste className="size-3.5" />
          {t("platforms.key.pasteSave")}
        </button>
      </div>
    </>
  );
}

/** The two ways to give a platform its key: sign in, which is the easier one, or paste it. */
export function QuickConnect({
  target,
  onDone,
  onPaste,
  onCancel,
  withField = false,
  autoFocus = false,
  chatBridge = true,
  size = "sm",
  className,
}: {
  target: Target;
  onDone?: () => void;
  /** Swaps a key that is saved, which this leaves as it was. */
  onCancel?: () => void;
  /** Shows the field for the key along with the sign-in, for whoever came to paste it. */
  withField?: boolean;
  autoFocus?: boolean;
  /** Where the key is pasted, for a destination that needs more than the field here. */
  onPaste?: () => void;
  /** Offer to add the platform's chat after connecting; first-run setup handles chat itself. */
  chatBridge?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t, locale } = useI18n();
  const done = () => {
    if (chatBridge) offerChatBridge(target.platformId, t, locale);
    onDone?.();
  };
  const connect = useConnectAccount(target, done);
  const [asked, setAsked] = useState(false);
  const pasting = asked || withField || !!onCancel || !connect.canLogin;

  const waiting =
    connect.phase === "login" && connect.account?.state === "code";

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {connect.canLogin && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button
            variant="primary"
            size={size}
            onClick={connect.connect}
            loading={connect.busy}
            disabled={connect.busy}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- Another screen sent the streamer here to solve this.
            autoFocus={autoFocus && !pasting}
          >
            {!connect.busy && !connect.signedIn && <LogIn className="size-4" />}
            {connectLabel(connect, target.platformId, { t, locale })}
          </Button>
          {connect.phase === "login" ? (
            <button
              type="button"
              onClick={connect.cancel}
              className="text-xs font-semibold text-ink-faint hover:text-ink"
            >
              {t("components.connect.cancel")}
            </button>
          ) : (
            !pasting && (
              <button
                type="button"
                onClick={onPaste ?? (() => setAsked(true))}
                className="text-xs font-bold text-brass hover:underline"
              >
                {t("components.connect.pasteInstead")}
              </button>
            )
          )}
        </div>
      )}
      <AnimatePresence initial={false}>
        {waiting && connect.account && (
          <LoginWaitNotice account={connect.account} />
        )}
      </AnimatePresence>
      {connect.failure && (
        <p role="alert" className="text-sm font-semibold text-bad">
          {connect.failure}
        </p>
      )}
      <AnimatePresence initial={false}>
        {pasting && (
          <m.div
            key="paste"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            // The margin and the padding leave room for the ring of a focused field.
            className="-m-1 overflow-hidden"
          >
            <div className="p-1">
              <PasteKey
                target={target}
                primary={!connect.canLogin}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- Only for a field the user has just asked for.
                autoFocus={autoFocus || asked}
                onDone={done}
                onCancel={onCancel}
              />
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Pass the caller's locale to avoid shared-state races between webviews.
export function offerChatBridge(
  platformId: PlatformId,
  t: I18n["t"],
  locale: Locale,
) {
  const account = destinationAccount(platformId);
  const chat = account && CHAT_PROVIDERS.find((p) => p.account === account);
  if (!account || !chat) return;
  const sources = useStore.getState().config?.settings.chatSources ?? [];
  if (sources.some((s) => s.platform === chat.id)) return;
  // Record the offer immediately, regardless of whether it is accepted or dismissed.
  const offeredKey = `corneta.chatBridgeOffered.${platformId}`;
  try {
    if (localStorage.getItem(offeredKey)) return;
    localStorage.setItem(offeredKey, "1");
  } catch {
    /* Unavailable storage may repeat the offer; it must not prevent offering chat setup. */
  }
  const pt = accountProvider(account)?.pt.of;
  const platformLabel =
    locale === "pt-BR" && pt ? pt : platformName(platformId, t);
  toast.action(
    t("platforms.chatBridge.ask", { platform: platformLabel }),
    t("platforms.chatBridge.cta"),
    () => {
      const st = useStore.getState();
      const cur = st.config?.settings.chatSources ?? [];
      // A connected account is offered in the Channels tab with its channel filled in.
      const loggedIn = st.chatLogin[account].state === "connected";
      // The source may have been created while the toast was visible.
      if (!loggedIn && !cur.some((s) => s.platform === chat.id)) {
        st.setSettings({
          chatSources: [
            ...cur,
            {
              id: uid("src"),
              platform: chat.id,
              value: "",
              name: "",
              enabled: true,
            },
          ],
        });
      }
      st.requestChatConfig("canais");
      st.requestNavigate("chat");
    },
  );
}
