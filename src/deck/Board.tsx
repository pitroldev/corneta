import { memo as memoComponent } from "react";
import {
  useContext,
  useEffect,
  useId,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  LoaderCircle,
  MicVocal,
  Minus,
  PenLine,
  Plug,
  Plus,
  Radio,
  Shield,
  Tag,
  TriangleAlert,
  TvMinimal,
  X,
} from "lucide-react";
import { COUNTER_ICONS } from "../lib/counterIcons";
import { useI18n, type MessageKey } from "../lib/i18n";
import type { CounterState } from "../lib/types";
import {
  GO_LIVE_HOLD_MS,
  keyView,
  type KeyContext,
  type KeyView,
} from "./keys";
import {
  MAX_KEYS,
  countEcho,
  findCounter,
  type DeckState,
  type EntryStep,
} from "./model";
import { DECK_PROTECTIONS } from "./protections";
import { HoldMode, buzz, platformLabel, useHold } from "./ui";

const LONG_PRESS_MS = 480;

interface KeyProps {
  id: string;
  view: KeyView;
  wide: boolean;
  busy: boolean;
  offline: boolean;
  onPress: () => void;
  onBlocked: (why: string) => void;
  onLongPress?: () => void;
  onTooShort?: () => void;
}

function keyClass(view: KeyView, wide: boolean, busy: boolean) {
  return ["key", wide && "wide-key", view.tone, busy && "busy"]
    .filter(Boolean)
    .join(" ");
}

function KeyFace({
  view,
  busy,
  holding,
}: {
  view: KeyView;
  busy: boolean;
  holding?: string;
}) {
  const Icon = busy ? LoaderCircle : view.icon;
  return (
    <>
      {view.hold && <span className="fill" />}
      <Icon className={busy ? "ic spin" : "ic"} aria-hidden />
      <span className="t">
        <b>{holding ?? view.label}</b>
        <small>{view.sub}</small>
      </span>
    </>
  );
}

function HoldKey({
  view,
  wide,
  busy,
  offline,
  onPress,
  onBlocked,
  onTooShort,
}: KeyProps) {
  const { t } = useI18n();
  const blocked = offline ? t("deck.link.offToast") : view.blocked;
  const hold = useHold<HTMLButtonElement>(
    view.hold ?? 1000,
    onPress,
    () => onTooShort?.(),
    !!blocked || busy,
  );
  return (
    <>
      <button
        type="button"
        ref={hold.ref}
        className={`${keyClass(view, wide, busy)} ${hold.holding ? "holding" : ""}`}
        aria-disabled={blocked ? true : undefined}
        aria-busy={busy || undefined}
        {...hold.handlers}
        onClick={(e) => (blocked ? onBlocked(blocked) : hold.activate(e))}
      >
        <KeyFace
          view={view}
          busy={busy}
          holding={hold.holding ? t("deck.key.holding") : undefined}
        />
      </button>
      {hold.confirmation}
    </>
  );
}

function TapKey({
  view,
  wide,
  busy,
  offline,
  onPress,
  onBlocked,
  onLongPress,
}: KeyProps) {
  const { t } = useI18n();
  const blocked = offline ? t("deck.link.offToast") : view.blocked;
  const press = useRef<{
    timer: ReturnType<typeof setTimeout>;
    fired: boolean;
  } | null>(null);
  const release = () => {
    if (press.current) clearTimeout(press.current.timer);
  };
  return (
    <button
      type="button"
      className={keyClass(view, wide, busy)}
      aria-pressed={view.pressed}
      aria-disabled={blocked ? true : undefined}
      aria-busy={busy || undefined}
      data-on-brass={
        view.tone === "brand" || view.tone === "on" ? true : undefined
      }
      onPointerDown={(e) => {
        if (e.button !== 0 || !onLongPress || blocked) return;
        const state = {
          fired: false,
          timer: setTimeout(() => {
            state.fired = true;
            buzz(25);
            onLongPress();
          }, LONG_PRESS_MS),
        };
        press.current = state;
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(e) => onLongPress && e.preventDefault()}
      onClick={() => {
        const fired = press.current?.fired;
        press.current = null;
        if (fired) return;
        if (blocked) onBlocked(blocked);
        else if (!busy) {
          buzz(12);
          onPress();
        }
      }}
    >
      <KeyFace view={view} busy={busy} />
    </button>
  );
}

function CounterKey({
  counter,
  wide,
  offline,
  onCount,
  onBlocked,
}: {
  counter: CounterState;
  wide: boolean;
  offline: boolean;
  onCount: (id: string, delta: 1 | -1) => Promise<number | null>;
  onBlocked: (why: string) => void;
}) {
  const { t } = useI18n();
  const [echo, dispatch] = useReducer(countEcho, null);
  useEffect(() => dispatch({ kind: "state" }), [counter.value]);
  const value = echo?.value ?? counter.value;
  const Icon = COUNTER_ICONS[counter.icon];
  const tap = (delta: 1 | -1) => {
    if (offline) return onBlocked(t("deck.link.offToast"));
    buzz(12);
    dispatch({ kind: "tap", delta, from: counter.value });
    void onCount(counter.id, delta).then((answer) =>
      dispatch({ kind: "answer", value: answer }),
    );
  };
  return (
    <div
      role="group"
      aria-label={counter.name}
      aria-disabled={offline || undefined}
      className={`key tally ${wide ? "wide-key" : ""}`}
    >
      <span className="who">
        <Icon className="ic" aria-hidden />
        <b>{counter.name}</b>
        <output className="tnum" data-digits={String(value).length}>
          {value}
        </output>
      </span>
      <span className="taps">
        <button
          type="button"
          onClick={() => tap(-1)}
          aria-label={t("deck.counter.less", { name: counter.name })}
        >
          <Minus className="ic" aria-hidden />
        </button>
        <button
          type="button"
          className="more"
          onClick={() => tap(1)}
          aria-label={t("deck.counter.more", { name: counter.name })}
          data-on-brass
        >
          <Plus className="ic" aria-hidden />
        </button>
      </span>
    </div>
  );
}

export const Grid = memoComponent(function Grid({
  layout,
  ctx,
  busy,
  offline,
  onKey,
  onCount,
  onLabels,
  onBlocked,
  onTooShort,
}: {
  layout: string[];
  ctx: KeyContext;
  busy: ReadonlySet<string>;
  offline: boolean;
  onKey: (id: string) => void;
  /** Resolves with the new number, or null when the PC refused. */
  onCount: (id: string, delta: 1 | -1) => Promise<number | null>;
  onLabels: () => void;
  onBlocked: (why: string) => void;
  onTooShort: (id: string) => void;
}) {
  const { t } = useI18n();
  const { guardKeys } = useContext(HoldMode);
  return (
    <div className="grid">
      {layout.map((id, i) => {
        const counter = findCounter(id, ctx.state);
        if (counter)
          return (
            <div key={id} className={`slot ${i === 0 ? "wide" : ""}`}>
              <CounterKey
                counter={counter}
                wide={i === 0}
                offline={offline}
                onCount={onCount}
                onBlocked={onBlocked}
              />
            </div>
          );
        const base = keyView(id, ctx);
        const view =
          guardKeys &&
          !base.hold &&
          /^(brb$|mic$|break$|bye$|pause:|combo:)/.test(id)
            ? { ...base, hold: 600 }
            : base;
        const wide = i === 0;
        const props: KeyProps = {
          id,
          view,
          wide,
          busy: busy.has(id),
          offline,
          onPress: () => onKey(id),
          onBlocked,
          onTooShort: () => onTooShort(id),
          onLongPress: id === "mark" ? onLabels : undefined,
        };
        return (
          <div
            key={id}
            className={`slot ${wide ? "wide" : ""} ${wide && id === "mark" ? "has-side" : ""}`}
          >
            {view.hold ? <HoldKey {...props} /> : <TapKey {...props} />}
            {wide && id === "mark" && (
              <button
                type="button"
                className="side"
                onClick={() =>
                  offline ? onBlocked(t("deck.link.offToast")) : onLabels()
                }
                aria-label={t("deck.key.mark.withName")}
                data-on-brass
              >
                <Tag className="ic" aria-hidden />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
});

export function EditGrid({
  layout,
  ctx,
  selected,
  onPick,
  onRemove,
  onAdd,
}: {
  layout: string[];
  ctx: KeyContext;
  selected: number | null;
  onPick: (index: number) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  const picked = selected !== null ? layout[selected] : undefined;
  return (
    <>
      <p className="edit-hint" aria-live="polite">
        <ArrowLeftRight className="ic" aria-hidden />
        <span>
          {picked
            ? t("deck.edit.hintPicked", { label: keyView(picked, ctx).label })
            : layout.length
              ? t("deck.edit.hint")
              : t("deck.edit.empty")}
        </span>
      </p>
      <div className="grid editing">
        {layout.map((id, i) => {
          const view = keyView(id, ctx);
          const Icon = view.icon;
          return (
            <div
              key={id}
              className={`slot ${i === 0 ? "wide" : ""} ${selected === i ? "sel" : ""}`}
            >
              <button
                type="button"
                className={keyClass(
                  {
                    ...view,
                    tone: view.tone === "brand" ? "brand" : undefined,
                  },
                  i === 0,
                  false,
                )}
                aria-pressed={selected === i}
                onClick={() => onPick(i)}
                data-on-brass={view.tone === "brand" ? true : undefined}
              >
                <Icon className="ic" aria-hidden />
                <span className="t">
                  <b>{view.label}</b>
                  <small>{i === 0 ? t("deck.edit.wide") : view.sub}</small>
                </span>
              </button>
              <button
                type="button"
                className="remove"
                onClick={() => onRemove(i)}
                aria-label={t("deck.edit.remove", { label: view.label })}
              >
                <X className="ic" aria-hidden />
              </button>
            </div>
          );
        })}
        {layout.length < MAX_KEYS && (
          <div className="slot">
            <button type="button" className="addslot" onClick={onAdd}>
              <Plus className="ic" aria-hidden />
              {t("deck.edit.add")}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function ReadyRow({
  icon,
  title,
  detail,
  end,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  end:
    | { kind: "check" }
    | { kind: "text"; text: string; tone: "ok" | "warn" | "faint" }
    | { kind: "warn" };
}) {
  return (
    <div className="row">
      <span className="tile">{icon}</span>
      <span className="main">
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      {end.kind === "check" ? (
        <Check className="ic check" aria-hidden />
      ) : end.kind === "warn" ? (
        <TriangleAlert className="ic warn-ic" aria-hidden />
      ) : (
        <span className={`end ${end.tone} tnum`}>{end.text}</span>
      )}
    </div>
  );
}

const ENTRY_COPY: Record<EntryStep, { title: MessageKey; lede: MessageKey }> = {
  waiting: {
    title: "deck.ready.startingTitle",
    lede: "deck.ready.waitingLede",
  },
  late: { title: "deck.ready.lateTitle", lede: "deck.ready.lateLede" },
  picture: {
    title: "deck.ready.startingTitle",
    lede: "deck.ready.startingLede",
  },
};

function TitleRow({ title, onOpen }: { title: string; onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <>
      <h3 className="sec">{t("deck.ready.titleSection")}</h3>
      <div className="group">
        <button type="button" className="row" onClick={onOpen}>
          <span className="tile">
            <PenLine className="ic" aria-hidden />
          </span>
          <span className="main">
            <b>{title.trim() || t("deck.ready.titleEmpty")}</b>
            <small>{t("deck.ready.titleHint")}</small>
          </span>
          <ChevronRight className="ic chev" aria-hidden />
        </button>
      </div>
    </>
  );
}

/** The live is on its way: what it waits for, and the way out. */
export function Starting({
  step,
  offline,
  cancelling,
  title,
  onTitle,
  onCancel,
  onBlocked,
}: {
  step: EntryStep;
  offline: boolean;
  cancelling: boolean;
  title: string;
  onTitle: () => void;
  onCancel: () => void;
  onBlocked: (why: string) => void;
}) {
  const { t } = useI18n();
  // It can show up under the finger that still holds GO LIVE, so only a new press counts.
  const pressed = useRef(false);
  const copy = ENTRY_COPY[step];
  return (
    <>
      <div className="ready-head" role="status">
        <h2>{t(copy.title)}</h2>
        <p>{t(copy.lede)}</p>
      </div>
      <TitleRow title={title} onOpen={onTitle} />
      <div className="golive">
        <button
          type="button"
          className="btn btn-subtle btn-lg btn-block"
          aria-disabled={offline || cancelling || undefined}
          aria-busy={cancelling || undefined}
          onPointerDown={() => {
            pressed.current = true;
          }}
          onClick={(e) => {
            // The keyboard and screen readers click without a pointer.
            if (cancelling || (!pressed.current && e.detail !== 0)) return;
            if (offline) onBlocked(t("deck.link.offToast"));
            else onCancel();
          }}
        >
          {cancelling && <LoaderCircle className="ic spin" aria-hidden />}
          {t("deck.ready.cancel")}
        </button>
      </div>
    </>
  );
}

export function Ready({
  state,
  offline,
  onTitle,
  onGoLive,
  onBlocked,
}: {
  state: DeckState;
  offline: boolean;
  onTitle: () => void;
  onGoLive: () => void;
  onBlocked: (why: string) => void;
}) {
  const { t } = useI18n();
  const { platforms, total } = state.ready;
  const names = [
    ...new Set(state.targets.map((target) => platformLabel(target.platform))),
  ];
  const armed = DECK_PROTECTIONS.filter(({ id }) => state.protections[id]).map(
    ({ name }) => t(name),
  );
  const blocked = offline
    ? t("deck.link.offToast")
    : platforms === 0
      ? t("deck.ready.noPlatforms")
      : undefined;
  const hold = useHold<HTMLButtonElement>(
    GO_LIVE_HOLD_MS,
    onGoLive,
    () => onBlocked(t("deck.ready.holdHint")),
    !!blocked,
  );
  const mic = state.obs.mic;
  const hintId = useId();
  return (
    <>
      <div className="ready-head">
        <h2>{t("deck.ready.title")}</h2>
        <p>{t("deck.ready.lede")}</p>
      </div>
      {state.live.state === "error" && state.live.message && (
        <div className="alert bad" role="alert">
          <TriangleAlert className="ic" aria-hidden />
          <div className="txt">
            <b>{t("deck.ready.errorTitle")}</b>
            <p>{state.live.message}</p>
          </div>
        </div>
      )}
      <div className="group">
        <ReadyRow
          icon={<TvMinimal className="ic" aria-hidden />}
          title={t("deck.ready.platforms")}
          detail={total ? names.join(" · ") : t("deck.ready.platformsNone")}
          end={
            total
              ? {
                  kind: "text",
                  text: t("deck.ready.count", { n: platforms, total }),
                  tone: platforms === total ? "ok" : "warn",
                }
              : { kind: "warn" }
          }
        />
        <ReadyRow
          icon={<Plug className="ic" aria-hidden />}
          title={t("deck.ready.obs")}
          detail={
            state.obs.connected
              ? state.obs.scene
                ? t("deck.ready.obsScene", { scene: state.obs.scene })
                : t("deck.ready.obsOn")
              : t("deck.ready.obsOff")
          }
          end={state.obs.connected ? { kind: "check" } : { kind: "warn" }}
        />
        {state.obs.connected && (
          <ReadyRow
            icon={<MicVocal className="ic" aria-hidden />}
            title={t("deck.ready.mic")}
            detail={
              mic
                ? mic.muted
                  ? t("deck.ready.micMuted", { name: mic.name })
                  : mic.name
                : t("deck.key.mic.none")
            }
            end={mic && !mic.muted ? { kind: "check" } : { kind: "warn" }}
          />
        )}
        <ReadyRow
          icon={<Shield className="ic" aria-hidden />}
          title={t("deck.ready.protections")}
          detail={
            armed.length ? armed.join(" · ") : t("deck.ready.protectionsNone")
          }
          end={{
            kind: "text",
            text: t("deck.ready.count", {
              n: armed.length,
              total: DECK_PROTECTIONS.length,
            }),
            tone: armed.length ? "ok" : "faint",
          }}
        />
      </div>
      <TitleRow title={state.title} onOpen={onTitle} />
      <div className="golive">
        <button
          type="button"
          ref={hold.ref}
          className={`btn btn-tomato btn-lg btn-block ${hold.holding ? "holding" : ""}`}
          aria-disabled={blocked ? true : undefined}
          aria-describedby={hintId}
          {...hold.handlers}
          onClick={(e) => (blocked ? onBlocked(blocked) : hold.activate(e))}
        >
          <span className="fill" />
          <span className="lbl">
            <Radio className="ic" aria-hidden />
            {hold.holding ? t("deck.key.holding") : t("deck.ready.goLive")}
          </span>
        </button>
        {hold.confirmation}
        <p className="fine" id={hintId}>
          {blocked ?? t("deck.ready.goLiveHint")}
        </p>
      </div>
    </>
  );
}
