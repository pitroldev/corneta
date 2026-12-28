import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin, MessageSquareReply, RefreshCw, RotateCcw } from "lucide-react";
import { useI18n, type MessageKey } from "../lib/i18n";
import { ALERT_KIND_META, alertDetail } from "../lib/alertText";
import { markFeedback } from "../lib/markMoment";
import type {
  AlertKind,
  DeckCombo,
  DeckNote,
  PlatformMark,
} from "../lib/types";
import type { Link } from "./client";
import { EditGrid, Grid, Ready, Starting } from "./Board";
import { Chat, Composer, Health, type Draft } from "./Feed";
import { pausePlatform, platformPaused, type KeyContext } from "./keys";
import {
  ALERT_TIME_MS,
  MAX_COMBOS,
  MAX_KEYS,
  findCombo,
  alertWanted,
  builtInLayout,
  effectiveLayout,
  entryStep,
  liveToEnd,
  newLiveId,
  stillAsked,
  swap,
  viewport,
  type DeckAlert,
  type DeckChat,
  type DeckNotice,
  type DeckState,
} from "./model";
import {
  ALERT_ICONS,
  Alerts,
  Head,
  Plats,
  Tabs,
  chipName,
  type Banner,
  type Tab,
} from "./parts";
import { ComboEditor, CombosSheet } from "./Combos";
import { PrefsSheet } from "./PrefsSheet";
import { Summary } from "./screens";
import {
  CatalogSheet,
  HowSheet,
  LabelsSheet,
  MenuSheet,
  SaySheet,
  SceneSheet,
  TargetSheet,
  TitleSheet,
  type SheetKind,
} from "./sheets";
import { useAlarm, useKeepAwake } from "./hardware";
import { HoldMode } from "./ui";
import type { DeckTarget } from "./model";
import { useDeckPrefs } from "./prefs";
import { buzz, platformLabel, Toasts, useToasts, type ToastKind } from "./ui";

const NOTICE_COPY: Record<DeckNotice, { title: MessageKey; body: MessageKey }> =
  {
    ingestRestarted: {
      title: "deck.notice.ingestRestarted.title",
      body: "deck.notice.ingestRestarted.body",
    },
  };

export type DeckEvent = { seq: number } & (
  { alert: DeckAlert } | { mention: DeckChat } | { notice: DeckNotice }
);

export interface Conn {
  state: DeckState;
  /** Phone clock when the state arrived. */
  receivedAt: number;
  chat: DeckChat[];
  /** Live chat lines received so far, for the unread badge. */
  chatSeq: number;
  link: Link;
  event: DeckEvent | null;
  command: (
    action: string,
    args?: Record<string, unknown>,
    timeoutMs?: number,
  ) => Promise<unknown>;
  reconnect: () => void;
  forget: () => void;
}

/** Phone or tablet by the screen itself, so a bigger interface keeps the same arrangement. */
function useViewport() {
  const [size, setSize] = useState(() =>
    viewport(window.innerWidth, window.innerHeight),
  );
  useEffect(() => {
    const onResize = () =>
      setSize((prev) => {
        const next = viewport(window.innerWidth, window.innerHeight);
        return next.form === prev.form && next.orient === prev.orient
          ? prev
          : next;
      });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
}

const SUMMARY_SEEN = "corneta.deck.summarySeen";
/** A picture that takes longer than this needs someone at the PC. */
const LATE_MS = 20_000;

function summarySeen(): number | null {
  try {
    const value = window.sessionStorage.getItem(SUMMARY_SEEN);
    return value ? Number(value) : null;
  } catch {
    return null;
  }
}

/** Results of a title change: one entry per signed-in platform. */
type TitleResults = Record<
  string,
  { ok: boolean; warn?: string; error?: string }
>;

export function Shell({
  conn,
  deviceName,
}: {
  conn: Conn;
  deviceName: string;
}) {
  const { t, tp, locale } = useI18n();
  const { state, command } = conn;
  const [prefs, setPrefs] = useDeckPrefs();
  const wake = useKeepAwake(prefs.keepAwake, prefs.allowVideo);
  const ring = useAlarm(prefs.alarm);
  const { form, orient } = useViewport();
  const toasts = useToasts();
  const toast = toasts.push;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  /** Confirmations of what the phone just did, which the streamer may turn off. */
  const confirm = useCallback(
    (
      kind: "marks" | "actions",
      tone: ToastKind,
      text: string,
      undo?: () => void,
    ) => {
      if (prefsRef.current.notify[kind]) toast(tone, text, undo);
    },
    [toast],
  );
  const [tab, setTab] = useState<Tab>("deck");
  const [side, setSide] = useState<Tab>("chat");
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [editing, setEditing] = useState<{
    layout: string[];
    selected: number | null;
  } | null>(null);
  const [confirmForget, setConfirmForget] = useState(false);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [draft, setDraft] = useState<Draft>({ text: "", platform: "" });
  const [event, setEvent] = useState<Banner | null>(null);
  const [dismissed, setDismissed] = useState<{
    black?: boolean;
    frozen?: boolean;
    silent?: boolean;
    mic?: boolean;
  }>({});
  const [seen, setSeen] = useState(conn.chatSeq);
  const [summaryGone, setSummaryGone] = useState(summarySeen);
  const inputRef = useRef<HTMLInputElement>(null);
  const breakMuted = useRef(false);

  const offline = conn.link !== "open";
  const live = state.live.state === "live";
  const ctx = useMemo<KeyContext>(() => ({ state, t }), [state, t]);
  const mode = useMemo(
    () => ({ twoTaps: prefs.twoTaps, guardKeys: prefs.guardKeys }),
    [prefs.twoTaps, prefs.guardKeys],
  );
  const layout = useMemo(() => effectiveLayout(state), [state]);
  const tablet = form === "tablet";
  const chatVisible = !editing && (tablet ? side === "chat" : tab === "chat");
  const [following, setFollowing] = useState(true);
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  const reading = chatVisible && following && visible;
  const unread = reading ? 0 : Math.max(0, conn.chatSeq - seen);
  const mic = state.obs.mic;

  useEffect(() => {
    if (reading) setSeen(conn.chatSeq);
  }, [reading, conn.chatSeq]);

  const failure = useCallback(
    (e: unknown) => {
      const message =
        e instanceof Error && e.message ? e.message : t("deck.toast.failed");
      toast("bad", message);
    },
    [t, toast],
  );

  const run = useCallback(
    async (key: string, task: () => Promise<void>) => {
      setBusy((prev) => new Set(prev).add(key));
      try {
        await task();
      } catch (e) {
        failure(e);
      } finally {
        setBusy((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [failure],
  );

  const mark = useCallback(
    (label?: string) =>
      run("mark", async () => {
        buzz(20);
        const data = (await command("mark", label ? { label } : {})) as {
          marks?: PlatformMark[];
        } | null;
        const { success, warnings } = markFeedback(data?.marks ?? [], {
          t,
          locale,
        });
        if (warnings.length) toast("info", warnings[0]!);
        else
          confirm(
            "marks",
            "ok",
            label ? t("deck.toast.markedLabel", { label }) : success,
          );
      }),
    [command, confirm, locale, run, t, toast],
  );

  const setMic = useCallback(
    (muted: boolean) =>
      run("mic", async () => {
        await command("mic", { muted });
        if (!muted) breakMuted.current = false;
        confirm(
          "actions",
          "info",
          muted ? t("deck.toast.micMuted") : t("deck.toast.micOpen"),
          () =>
            void run("mic", async () => {
              await command("mic", { muted: !muted });
            }),
        );
      }),
    [command, confirm, run, t],
  );

  const toggleBrb = useCallback(
    () =>
      run("brb", async () => {
        const on = !state.live.forcedBrb;
        await command("brb", { on });
        if (!on && breakMuted.current && state.obs.mic?.muted) {
          breakMuted.current = false;
          await command("mic", { muted: false });
          confirm(
            "actions",
            "info",
            t("deck.toast.brbOffMic"),
            () =>
              void run("brb", async () => {
                await command("brb", { on: true });
                await command("mic", { muted: true });
                breakMuted.current = true;
              }),
          );
          return;
        }
        confirm(
          "actions",
          "info",
          on ? t("deck.toast.brbOn") : t("deck.toast.brbOff"),
          () =>
            void run("brb", async () => {
              await command("brb", { on: !on });
            }),
        );
      }),
    [command, confirm, run, state.live.forcedBrb, state.obs.mic?.muted, t],
  );

  const [retryMessage, setRetryMessage] = useState<{
    text: string;
    platform: string;
    ids: string[];
    notice: string;
  } | null>(null);
  const postMessage = useCallback(
    async (
      text: string,
      platform = "",
      retryIds?: string[],
      onAccepted?: () => void,
    ) => {
      const result = (await command("say", {
        text,
        ...(platform ? { platform } : {}),
        ...(retryIds ? { retryIds } : {}),
      })) as import("../lib/api/types").ChatSendResult | null;
      onAccepted?.();
      if (result?.failures.length) {
        const failures = result.failures;
        const notice = t("deck.send.partial", {
          accepted: result.accepted.length,
          total: result.accepted.length + failures.length,
          channels: failures.map((f) => f.label).join(", "),
        });
        setRetryMessage({
          text,
          platform,
          ids: failures.map((f) => f.id),
          notice,
        });
        throw new Error(notice);
      }
      if (retryIds)
        setRetryMessage((current) =>
          current?.ids === retryIds ? null : current,
        );
    },
    [command, t],
  );
  const say = useCallback(
    (text: string, platform: string, after?: () => void) =>
      run("say", async () => {
        await postMessage(text, platform, undefined, after);
        confirm(
          "actions",
          "ok",
          platform
            ? t("deck.toast.sentOne", { platform: platformLabel(platform) })
            : t("deck.toast.sentAll"),
        );
      }),
    [postMessage, confirm, run, t],
  );

  const pause = useCallback(
    (platform: string, paused: boolean) =>
      run(`pause:${platform}`, async () => {
        await command("pause", { platform, paused });
        const name = platformLabel(platform);
        confirm(
          "actions",
          "info",
          paused
            ? t("deck.toast.paused", { platform: name })
            : t("deck.toast.resumed", { platform: name }),
        );
      }),
    [command, confirm, run, t],
  );

  const scene = useCallback(
    (name: string) =>
      run("scene", async () => {
        await command("scene", { name });
        setDismissed((d) => ({ ...d, black: false, frozen: false }));
        confirm("actions", "ok", t("deck.toast.scene", { scene: name }));
      }),
    [command, confirm, run, t],
  );

  const saveTitle = useCallback(
    (title: string, game: string) =>
      run("title", async () => {
        const results = ((await command(
          "title",
          game ? { title, game } : { title },
        )) ?? {}) as TitleResults;
        const entries = Object.entries(results);
        const failed = entries.find(([, r]) => !r.ok);
        const warned = entries.find(([, r]) => r.ok && r.warn);
        if (failed)
          toast(
            "bad",
            `${platformLabel(failed[0])}: ${failed[1].error ?? t("deck.toast.failed")}`,
          );
        else if (warned)
          toast("info", `${platformLabel(warned[0])}: ${warned[1].warn}`);
        else if (entries.length)
          confirm(
            "actions",
            "ok",
            t("deck.toast.titleAll", {
              platforms: entries.map(([p]) => platformLabel(p)).join(", "),
            }),
          );
        else confirm("actions", "info", t("deck.toast.titleSaved"));
      }),
    [command, confirm, run, t, toast],
  );

  const chatOk = state.chatPlatforms.length > 0;

  const takeBreak = useCallback(
    () =>
      run("break", async () => {
        if (!state.live.forcedBrb) await command("brb", { on: true });
        if (state.obs.connected && state.obs.mic && !state.obs.mic.muted) {
          await command("mic", { muted: true });
          breakMuted.current = true;
        }
        if (chatOk) await postMessage(t("deck.combo.break.chat"));
        await command("mark", { label: t("deck.labels.break") });
        buzz(30);
        confirm(
          "actions",
          "ok",
          chatOk ? t("deck.toast.break") : t("deck.toast.breakNoChat"),
        );
      }),
    [
      chatOk,
      postMessage,
      command,
      confirm,
      run,
      state.live.forcedBrb,
      state.obs.connected,
      state.obs.mic,
      t,
    ],
  );

  const sayBye = useCallback(
    () =>
      run("bye", async () => {
        if (chatOk) await postMessage(t("deck.combo.bye.chat"));
        await command("mark", { label: t("deck.combo.bye.mark") });
        confirm(
          "actions",
          "ok",
          chatOk ? t("deck.toast.bye") : t("deck.toast.byeNoChat"),
        );
      }),
    [chatOk, command, confirm, run, t, postMessage],
  );

  const engine = state.live.state;
  const [lastAsked, setAsked] = useState<string | null>(null);
  const asked = stillAsked(lastAsked, state.live);
  const toEnd = liveToEnd(state.live, asked);
  /** The live this phone asked for, until it is on the air. */
  const awaited = useRef<string | null>(null);
  const lastEngine = useRef(engine);
  useEffect(() => {
    const before = lastEngine.current;
    lastEngine.current = engine;
    if (engine === "live" && awaited.current)
      confirm("actions", "ok", t("golive.toast.live"));
    if (engine === "live" || before === "starting") awaited.current = null;
  }, [engine, confirm, t]);

  const noPicture = engine === "starting" && !state.live.ingestLive;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!noPicture) return setLate(false);
    const timer = setTimeout(() => setLate(true), LATE_MS);
    return () => clearTimeout(timer);
  }, [noPicture]);

  const step = entryStep(state.live, asked !== null, late);

  const forgetStart = useCallback((id: string | null) => {
    setAsked((now) => (now === id ? null : now));
    if (awaited.current === id) awaited.current = null;
  }, []);

  const goLive = useCallback(
    () =>
      run("start", async () => {
        const id = newLiveId();
        awaited.current = id;
        setAsked(id);
        setLate(false);
        let note: DeckNote | null;
        try {
          note = (await command("start", { live: id }, 70_000)) as typeof note;
        } catch (error) {
          forgetStart(id);
          throw error;
        }
        if (note === "cancelled") return forgetStart(id);
        setAsked((now) => (now === id ? null : now));
        if (note === "needsHand" && awaited.current === id) setLate(true);
      }),
    [command, forgetStart, run],
  );

  const stop = useCallback(
    () =>
      run("stop", async () => {
        const note = (await command(
          "stop",
          { live: toEnd },
          70_000,
        )) as DeckNote | null;
        // The PC may take longer to answer the start that this has just ended.
        forgetStart(asked);
        if (note === "cancelled")
          return confirm("actions", "info", t("golive.toast.canceled"));
        if (note === "another")
          return confirm("actions", "info", t("deck.toast.alreadyOver"));
        buzz(40);
        confirm("actions", "ok", t("deck.toast.stopped"));
      }),
    [asked, command, confirm, forgetStart, run, t, toEnd],
  );

  const openReply = useCallback(
    (message: DeckChat) => {
      setEvent(null);
      setDraft({
        text: `@${message.author} `,
        platform: state.chatPlatforms.includes(message.platform)
          ? message.platform
          : "",
      });
      if (tablet) setSide("chat");
      else setTab("chat");
      setTimeout(() => {
        const input = inputRef.current;
        if (!input) return;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }, 0);
    },
    [state.chatPlatforms, tablet],
  );

  const highlightChat = useCallback(
    (message: DeckChat) =>
      run("highlight", async () => {
        await command("highlightChat", { messageId: message.id });
        buzz(20);
        confirm(
          "actions",
          "ok",
          t("deck.toast.highlighted", { author: message.author }),
        );
      }),
    [command, confirm, run, t],
  );

  const clearHighlightChat = useCallback(
    () =>
      run("highlight", async () => {
        await command("clearHighlight");
        confirm("actions", "info", t("deck.toast.highlightCleared"));
      }),
    [command, confirm, run, t],
  );

  const runCombo = useCallback(
    (combo: DeckCombo) =>
      run(`combo:${combo.id}`, async () => {
        const errors: string[] = [];
        for (const [index, step] of combo.steps.entries()) {
          try {
            switch (step.action) {
              case "mark":
                await command("mark", step.label ? { label: step.label } : {});
                break;
              case "brb":
                await command("brb", { on: !!step.on });
                break;
              case "mic":
                await command("mic", { muted: !!step.muted });
                break;
              case "scene":
                await command("scene", { name: step.scene });
                break;
              case "say":
                await postMessage(step.text ?? "", step.platform);
                break;
              case "pause":
                await command("pause", {
                  platform: step.platform,
                  paused: !!step.paused,
                });
                break;
              case "wait":
                await new Promise((r) =>
                  setTimeout(r, (step.seconds ?? 3) * 1000),
                );
                break;
            }
          } catch (e) {
            if (step.required) {
              toast(
                "bad",
                t("deck.combo.halted", {
                  step: index + 1,
                  done: index - errors.length,
                  pending: combo.steps.length - index - 1,
                  error:
                    e instanceof Error ? e.message : t("deck.toast.failed"),
                }),
              );
              return;
            }
            errors.push(
              e instanceof Error && e.message
                ? e.message
                : t("deck.toast.failed"),
            );
          }
        }
        if (errors.length)
          toast(
            "bad",
            t("deck.toast.comboPartial", {
              name: combo.name,
              done: combo.steps.length - errors.length,
              total: combo.steps.length,
              error: errors[0]!,
            }),
          );
        else {
          buzz(30);
          confirm("actions", "ok", t("deck.toast.combo", { name: combo.name }));
        }
      }),
    [command, confirm, run, t, toast, postMessage],
  );

  const count = useCallback(
    async (id: string, delta: 1 | -1) => {
      try {
        const data = (await command("counter", { id, delta })) as {
          value: number;
        };
        return data.value;
      } catch (e) {
        failure(e);
        return null;
      }
    },
    [command, failure],
  );

  const saveCombos = useCallback(
    (next: DeckCombo[], done: () => void) =>
      run("combos", async () => {
        await command("combos", { combos: next });
        done();
      }),
    [command, run],
  );

  const onKey = useCallback(
    (id: string) => {
      const combo = findCombo(id, state);
      if (combo) return runCombo(combo);
      const platform = pausePlatform(id);
      if (platform) return pause(platform, !platformPaused(state, platform));
      switch (id) {
        case "mark":
          return mark();
        case "brb":
          return toggleBrb();
        case "mic":
          return setMic(!mic?.muted);
        case "scene":
          return setSheet({ kind: "scene" });
        case "title":
          return setSheet({ kind: "title" });
        case "say":
          return setSheet({ kind: "say" });
        case "stop":
          return stop();
        case "break":
          return takeBreak();
        case "bye":
          return sayBye();
      }
    },
    [
      mark,
      mic?.muted,
      pause,
      runCombo,
      sayBye,
      setMic,
      state,
      stop,
      takeBreak,
      toggleBrb,
    ],
  );

  // A new chat alert or @mention takes the event banner for a while.
  const lastEvent = useRef(conn.event?.seq ?? 0);
  useEffect(() => {
    const next = conn.event;
    if (!next || next.seq === lastEvent.current) return;
    lastEvent.current = next.seq;
    let banner: Banner;
    if ("alert" in next) {
      const alert = next.alert;
      if (!alertWanted(alert, prefsRef.current.notify)) return;
      const meta = ALERT_KIND_META[alert.kind as AlertKind];
      if (!meta) return;
      const detail = alertDetail(
        {
          ...alert,
          kind: alert.kind as AlertKind,
          amount: alert.amount ?? undefined,
          currency: alert.currency ?? undefined,
          tier: alert.tier ?? undefined,
        },
        { t, tp },
      );
      const where = platformLabel(alert.platform);
      const canThank = state.chatPlatforms.length > 0;
      banner = {
        id: "event",
        tone: "brass",
        polite: true,
        icon: (
          <span className="emoji" aria-hidden>
            {meta.emoji}
          </span>
        ),
        title: `${alert.user} ${t(meta.verbKey)}`,
        body: [detail, where].filter(Boolean).join(" · "),
        dismissible: true,
        action:
          alert.kind === "raid"
            ? {
                label: t("deck.event.markRaid"),
                icon: <MapPin className="ic" aria-hidden />,
                run: () => {
                  setEvent(null);
                  void mark(t("deck.labels.raid"));
                },
              }
            : canThank
              ? {
                  label: t("deck.event.thank"),
                  run: () => {
                    setEvent(null);
                    const platform = state.chatPlatforms.includes(
                      alert.platform,
                    )
                      ? alert.platform
                      : "";
                    void say(
                      t("deck.event.thanks", { user: alert.user }),
                      platform,
                    );
                  },
                }
              : undefined,
      };
    } else if ("notice" in next) {
      const copy = NOTICE_COPY[next.notice];
      banner = {
        id: "event",
        tone: "brass",
        polite: true,
        icon: <RefreshCw className="ic" aria-hidden />,
        title: t(copy.title),
        body: t(copy.body),
        dismissible: true,
      };
    } else {
      if (!prefsRef.current.notify.mentions) return;
      const message = next.mention;
      banner = {
        id: "event",
        tone: "brass",
        polite: true,
        icon: <MessageSquareReply className="ic" aria-hidden />,
        title: t("deck.event.mention", {
          user: message.author,
          platform: platformLabel(message.platform),
        }),
        body: `“${message.text}”`,
        dismissible: true,
        action: state.chatPlatforms.length
          ? { label: t("deck.chat.reply"), run: () => openReply(message) }
          : undefined,
      };
    }
    buzz(30);
    setEvent(banner);
  }, [conn.event, mark, openReply, say, state.chatPlatforms, t, tp]);

  const alertMs = ALERT_TIME_MS[prefs.alertTime];
  useEffect(() => {
    if (!event || alertMs === null) return;
    const timer = setTimeout(() => setEvent(null), alertMs);
    return () => clearTimeout(timer);
  }, [event, alertMs]);

  const blackOn = live && state.live.blackScreen;
  const frozenOn = live && state.live.frozenScreen;
  const micMutedLive =
    live && !state.live.forcedBrb && !!mic?.muted && prefs.notify.micMuted;
  // A mic muted in OBS has its own, more precise alert with the fix on it.
  const silentOn = live && state.live.silentAudio && !micMutedLive;
  const signalLost = live && state.live.signalLost;

  // A dismissed alarm comes back the next time the problem starts.
  useEffect(() => {
    if (!blackOn) setDismissed((d) => (d.black ? { ...d, black: false } : d));
  }, [blackOn]);
  useEffect(() => {
    if (!frozenOn)
      setDismissed((d) => (d.frozen ? { ...d, frozen: false } : d));
  }, [frozenOn]);
  useEffect(() => {
    if (!silentOn)
      setDismissed((d) => (d.silent ? { ...d, silent: false } : d));
  }, [silentOn]);
  useEffect(() => {
    if (!micMutedLive) setDismissed((d) => (d.mic ? { ...d, mic: false } : d));
  }, [micMutedLive]);
  useEffect(() => {
    if (blackOn || frozenOn || silentOn || signalLost) {
      buzz(70);
      ring();
    }
  }, [blackOn, frozenOn, silentOn, signalLost, ring]);

  const banners = useMemo(() => {
    const list: Banner[] = [];
    if (offline)
      list.push({
        id: "link",
        tone: "warn",
        icon: ALERT_ICONS.link,
        title: t("deck.link.title"),
        body: live ? t("deck.link.bodyLive") : t("deck.link.body"),
        action: {
          label: t("deck.link.retry"),
          icon: ALERT_ICONS.retry,
          run: conn.reconnect,
        },
      });
    if (blackOn && !dismissed.black)
      list.push({
        id: "black",
        tone: "bad",
        icon: ALERT_ICONS.black,
        title: t("deck.alert.black.title"),
        body: t("deck.alert.black.body"),
        action:
          state.obs.connected && state.obs.scenes.length
            ? {
                label: t("deck.alert.black.action"),
                icon: ALERT_ICONS.scene,
                run: () => setSheet({ kind: "scene" }),
              }
            : undefined,
        dismissible: true,
      });
    if (frozenOn && !blackOn && !dismissed.frozen)
      list.push({
        id: "frozen",
        tone: "bad",
        icon: ALERT_ICONS.frozen,
        title: t("deck.alert.frozen.title"),
        body: t("deck.alert.frozen.body"),
        action:
          state.obs.connected && state.obs.scenes.length
            ? {
                label: t("deck.alert.frozen.action"),
                icon: ALERT_ICONS.scene,
                run: () => setSheet({ kind: "scene" }),
              }
            : undefined,
        dismissible: true,
      });
    if (silentOn && !dismissed.silent)
      list.push({
        id: "silent",
        tone: "bad",
        icon: ALERT_ICONS.silent,
        title: t("deck.alert.silent.title"),
        body: t("deck.alert.silent.body"),
        dismissible: true,
      });
    if (signalLost)
      list.push({
        id: "signal",
        tone: "bad",
        icon: ALERT_ICONS.signal,
        title: t("deck.alert.signal.title"),
        body: state.live.brbArmed
          ? t("deck.alert.signal.bodyBrb")
          : t("deck.alert.signal.body"),
      });
    if (micMutedLive && !dismissed.mic)
      list.push({
        id: "mic",
        tone: "bad",
        icon: ALERT_ICONS.mic,
        title: t("deck.alert.mic.title"),
        body: t("deck.alert.mic.body"),
        action: {
          label: t("deck.alert.mic.action"),
          icon: ALERT_ICONS.openMic,
          run: () => void setMic(false),
        },
        dismissible: true,
      });
    const reconnecting = state.targets.filter(
      (target) => target.state === "reconnecting",
    );
    if (live && reconnecting.length)
      list.push({
        id: "reconnecting",
        tone: "warn",
        polite: true,
        icon: ALERT_ICONS.reconnecting,
        title: t("deck.alert.reconnecting.title", {
          platforms: reconnecting
            .map((target) => chipName(state, target))
            .join(", "),
        }),
        body: t("deck.alert.reconnecting.body"),
      });
    if (event) list.push(event);
    return list;
  }, [
    blackOn,
    conn.reconnect,
    dismissed,
    event,
    frozenOn,
    live,
    micMutedLive,
    offline,
    setMic,
    signalLost,
    silentOn,
    state,
    t,
  ]);

  const dismiss = (id: string) => {
    if (id === "event") setEvent(null);
    if (id === "black" || id === "frozen" || id === "silent" || id === "mic")
      setDismissed((d) => ({ ...d, [id]: true }));
  };

  const startEdit = () => {
    setSheet(null);
    setTab("deck");
    setEditing({ layout, selected: null });
  };

  const finishEdit = () => {
    if (!editing?.layout.length) return;
    const keys = editing.layout;
    if (keys.join() === layout.join()) {
      setEditing(null);
      return;
    }
    void run("layout", async () => {
      await command("layout", { keys });
      setEditing(null);
      toast("ok", t("deck.toast.layoutSaved"));
    });
  };

  const forget = () => {
    if (!confirmForget) {
      setConfirmForget(true);
      setTimeout(() => setConfirmForget(false), 4000);
      return;
    }
    setSheet(null);
    conn.forget();
  };

  const closeSheet = useCallback(() => setSheet(null), []);

  const openTarget = useCallback(
    (target: DeckTarget) => setSheet({ kind: "target", id: target.id }),
    [],
  );
  const openLabels = useCallback(() => setSheet({ kind: "labels" }), []);
  const openTitle = () => setSheet({ kind: "title" });
  const showBlocked = useCallback((why: string) => toast("info", why), [toast]);
  const showHint = useCallback(
    (id: string) =>
      toast(
        "info",
        id === "stop" ? t("deck.key.stop.hint") : t("deck.guard.hint"),
      ),
    [toast, t],
  );
  const flipMic = useCallback(
    () => void setMic(!mic?.muted),
    [mic?.muted, setMic],
  );
  const canReply = useCallback(
    (platform: string) => state.chatPlatforms.includes(platform) && !offline,
    [state.chatPlatforms, offline],
  );
  const sessionEnded =
    state.session.endedAt !== null &&
    state.session.startedAt !== null &&
    !live &&
    state.live.state !== "starting" &&
    summaryGone !== state.session.startedAt;

  const composing = !tablet && !editing && tab === "chat";
  const root = [
    "deck",
    form,
    orient,
    composing && "composing",
    `keys-${prefs.keys}`,
    `cols-${prefs.columns}`,
    `chat-${prefs.chat}`,
    `alerts-${prefs.alerts}`,
    prefs.hand === "left" && "left",
  ]
    .filter(Boolean)
    .join(" ");

  if (sessionEnded)
    return (
      <div className={root}>
        <Summary
          session={state.session}
          onCopied={(ok) =>
            toast(
              ok ? "ok" : "bad",
              ok
                ? t("deck.toast.copied", { n: state.session.marks.length })
                : t("deck.toast.copyFailed"),
            )
          }
          onDone={() => {
            const started = state.session.startedAt;
            setSummaryGone(started);
            try {
              window.sessionStorage.setItem(SUMMARY_SEEN, String(started));
            } catch {
              // Without storage the summary shows again after a reload.
            }
          }}
        />
        <Toasts items={toasts.items} onDismiss={toasts.dismiss} />
      </div>
    );

  const head = editing ? (
    <header className="edit-head">
      <h2>{t("deck.edit.title")}</h2>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() =>
          setEditing({
            layout: builtInLayout(state),
            selected: null,
          })
        }
      >
        <RotateCcw className="ic" aria-hidden />
        {t("deck.edit.reset")}
      </button>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={!editing.layout.length || busy.has("layout")}
        onClick={finishEdit}
        aria-busy={busy.has("layout") || undefined}
        data-on-brass
      >
        {t("deck.edit.done")}
      </button>
    </header>
  ) : (
    <Head
      state={state}
      receivedAt={conn.receivedAt}
      onMenu={() => setSheet({ kind: "menu" })}
    />
  );

  const plats = editing ? null : <Plats state={state} onOpen={openTarget} />;

  const alerts = editing ? null : (
    <Alerts items={banners} onDismiss={dismiss} />
  );

  const deckContent = (
    <HoldMode.Provider value={mode}>
      {editing ? (
        <EditGrid
          layout={editing.layout}
          ctx={ctx}
          selected={editing.selected}
          onPick={(i) => {
            const { selected } = editing;
            if (selected === null) setEditing({ ...editing, selected: i });
            else if (selected === i) setEditing({ ...editing, selected: null });
            else {
              buzz(10);
              setEditing({
                layout: swap(editing.layout, selected, i),
                selected: null,
              });
            }
          }}
          onRemove={(i) =>
            setEditing({
              layout: editing.layout.filter((_, j) => j !== i),
              selected: null,
            })
          }
          onAdd={() => setSheet({ kind: "catalog" })}
        />
      ) : live ? (
        <Grid
          layout={layout}
          ctx={ctx}
          busy={busy}
          offline={offline}
          onKey={onKey}
          onCount={count}
          onLabels={openLabels}
          onBlocked={showBlocked}
          onTooShort={showHint}
        />
      ) : step ? (
        <Starting
          // A finger that went down on Cancel for one live must not cancel the next.
          key={toEnd}
          step={step}
          offline={offline}
          cancelling={busy.has("stop")}
          title={state.title}
          onTitle={openTitle}
          onCancel={stop}
          onBlocked={showBlocked}
        />
      ) : (
        <Ready
          state={state}
          offline={offline}
          onTitle={openTitle}
          onGoLive={goLive}
          onBlocked={showBlocked}
        />
      )}
    </HoldMode.Provider>
  );

  const chat = (
    <Chat
      light={prefs.theme === "light"}
      messages={conn.chat}
      unread={unread}
      onFollow={setFollowing}
      highlight={state.highlight}
      canHighlight={!offline}
      onHighlight={highlightChat}
      onClearHighlight={clearHighlightChat}
      canReply={canReply}
      onReply={openReply}
    />
  );
  const health = <Health state={state} onTarget={openTarget} onMic={flipMic} />;
  const composer = (
    <>
      {retryMessage && (
        <div className="deck-send-failure" role="status">
          {retryMessage.notice}
          <button
            className="btn"
            disabled={offline || busy.has("say")}
            onClick={() =>
              void run("say", () =>
                postMessage(
                  retryMessage.text,
                  retryMessage.platform,
                  retryMessage.ids,
                ),
              )
            }
          >
            {t("deck.send.retry")}
          </button>
          <button
            className="btn"
            aria-label={t("deck.toast.close")}
            onClick={() => setRetryMessage(null)}
          >
            ×
          </button>
        </div>
      )}
      <Composer
        platforms={state.chatPlatforms}
        draft={draft}
        onDraft={setDraft}
        busy={busy.has("say") || offline}
        inputRef={inputRef}
        onSend={() =>
          void say(draft.text.trim(), draft.platform, () =>
            setDraft((d) => (d === draft ? { ...d, text: "" } : d)),
          )
        }
      />
    </>
  );

  const target =
    sheet?.kind === "target"
      ? state.targets.find((x) => x.id === sheet.id)
      : undefined;
  const sheets = sheet && (
    <>
      {sheet.kind === "labels" && (
        <LabelsSheet
          onClose={closeSheet}
          onMark={(label) => {
            setSheet(null);
            void mark(label);
          }}
        />
      )}
      {sheet.kind === "scene" && (
        <SceneSheet
          state={state}
          onClose={closeSheet}
          onPick={(name) => {
            setSheet(null);
            void scene(name);
          }}
        />
      )}
      {sheet.kind === "title" && (
        <TitleSheet
          state={state}
          onClose={closeSheet}
          onSave={(title, game) => {
            setSheet(null);
            void saveTitle(title, game);
          }}
        />
      )}
      {sheet.kind === "say" && (
        <SaySheet
          state={state}
          onClose={closeSheet}
          onSay={(text, platform) => {
            setSheet(null);
            void say(text, platform);
          }}
        />
      )}
      {sheet.kind === "target" && target && (
        <TargetSheet
          state={state}
          target={target}
          onClose={closeSheet}
          onPause={(platform, paused) => {
            setSheet(null);
            void pause(platform, paused);
          }}
        />
      )}
      {sheet.kind === "menu" && (
        <MenuSheet
          state={state}
          deviceName={state.device?.name ?? deviceName}
          confirming={confirmForget}
          onClose={closeSheet}
          onEdit={startEdit}
          onPrefs={() => setSheet({ kind: "prefs" })}
          onCombos={() => setSheet({ kind: "combos" })}
          onHow={() => setSheet({ kind: "how" })}
          onForget={forget}
        />
      )}
      {sheet.kind === "how" && <HowSheet onClose={closeSheet} />}
      {sheet.kind === "prefs" && (
        <PrefsSheet
          wake={wake}
          prefs={prefs}
          samplePlatform={state.chatPlatforms[0] ?? state.targets[0]?.platform}
          onChange={setPrefs}
          onClose={closeSheet}
        />
      )}
      {sheet.kind === "combos" && (
        <CombosSheet
          state={state}
          onClose={closeSheet}
          onEdit={(id) => setSheet({ kind: "combo", id, back: "combos" })}
        />
      )}
      {sheet.kind === "combo" && (
        <ComboEditor
          key={sheet.id ?? "new"}
          state={state}
          combo={state.combos.find((c) => c.id === sheet.id) ?? null}
          busy={busy.has("combos")}
          onClose={() =>
            setSheet(sheet.back === "combos" ? { kind: "combos" } : null)
          }
          onSave={(combo) => {
            const exists = state.combos.some((c) => c.id === combo.id);
            const next = exists
              ? state.combos.map((c) => (c.id === combo.id ? combo : c))
              : [...state.combos, combo];
            void saveCombos(next, () => {
              confirm(
                "actions",
                "ok",
                t("deck.toast.comboSaved", { name: combo.name }),
              );
              // A combo made from the catalog while editing goes straight onto the deck.
              if (!exists && sheet.back === "catalog")
                setEditing((current) =>
                  current && current.layout.length < MAX_KEYS
                    ? {
                        layout: [...current.layout, `combo:${combo.id}`],
                        selected: null,
                      }
                    : current,
                );
              setSheet(sheet.back === "combos" ? { kind: "combos" } : null);
            });
          }}
          onDelete={(id) => {
            const gone = state.combos.find((c) => c.id === id);
            void saveCombos(
              state.combos.filter((c) => c.id !== id),
              () => {
                if (gone)
                  confirm(
                    "actions",
                    "info",
                    t("deck.toast.comboDeleted", { name: gone.name }),
                  );
                setEditing((current) =>
                  current
                    ? {
                        layout: current.layout.filter(
                          (key) => key !== `combo:${id}`,
                        ),
                        selected: null,
                      }
                    : current,
                );
                setSheet(sheet.back === "combos" ? { kind: "combos" } : null);
              },
            );
          }}
        />
      )}
      {sheet.kind === "catalog" && editing && (
        <CatalogSheet
          ctx={ctx}
          layout={editing.layout}
          canCreate={state.combos.length < MAX_COMBOS}
          onCreate={() =>
            setSheet({ kind: "combo", id: null, back: "catalog" })
          }
          onClose={closeSheet}
          onAdd={(id) => {
            setSheet(null);
            if (editing.layout.length < MAX_KEYS)
              setEditing({ layout: [...editing.layout, id], selected: null });
          }}
        />
      )}
    </>
  );

  const overlays = (
    <>
      <Toasts items={toasts.items} onDismiss={toasts.dismiss} />
      {sheets}
    </>
  );

  if (tablet)
    return (
      <div className={root}>
        <div className="t-top">
          {head}
          {plats}
        </div>
        <div className={`t-main ${editing ? "solo" : ""}`}>
          <section className="deckpane" aria-label={t("deck.tabs.deck")}>
            {alerts}
            <div className="body scroll">{deckContent}</div>
          </section>
          {!editing && (
            <aside className="sidepanel" aria-label={t("deck.side.label")}>
              <Tabs
                tab={side}
                onTab={setSide}
                unread={unread}
                tabs={["chat", "health"]}
                className="side-tabs"
              />
              <div className="side-body scroll">
                {side === "chat" ? chat : health}
              </div>
              {side === "chat" && composer}
            </aside>
          )}
        </div>
        {overlays}
      </div>
    );

  const body = editing
    ? deckContent
    : tab === "chat"
      ? chat
      : tab === "health"
        ? health
        : deckContent;
  const tabs = editing ? null : (
    <Tabs tab={tab} onTab={setTab} unread={unread} />
  );

  if (orient === "landscape")
    return (
      <div className={root}>
        <div className="rail">
          {head}
          {plats}
          {tabs}
        </div>
        <div className="main">
          {alerts}
          <div className="body scroll" key={editing ? "edit" : tab}>
            {body}
          </div>
          {tab === "chat" && !editing && composer}
        </div>
        {overlays}
      </div>
    );

  return (
    <div className={root}>
      {head}
      {plats}
      {alerts}
      <div className="body scroll" key={editing ? "edit" : tab}>
        {body}
      </div>
      {tab === "chat" && !editing && composer}
      {tabs}
      {overlays}
    </div>
  );
}
