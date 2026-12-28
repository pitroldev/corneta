import { ImageIcon, RotateCcw } from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useShallow } from "zustand/react/shallow";
import { Choice } from "../../components/Choice";
import { Button, IconButton, Input } from "../../components/ui";
import { api } from "../../lib/api";
import { LETTER_STACK } from "../../lib/canvasText";
import {
  channelName,
  isDressed,
  MAX_CHANNEL_NAME,
  pauseLook,
  posterLook,
  withName,
  type DrawnLook,
} from "../../lib/channelLook";
import {
  faceAt,
  LETTERS,
  PLACES,
  setApart,
  setTogether,
  sharedFace,
  withFace,
  withoutLook,
  type LookPatch,
  type Place,
} from "../../lib/channelPlaces";
import { I18nProvider, useI18n, useT } from "../../lib/i18n";
import { factsIn, posterOf, titleOf } from "../../lib/livePoster";
import { wasLive } from "../../lib/lives";
import { isAtTop } from "../../lib/overlayScene";
import { POSTER_SIZE } from "../../lib/poster";
import { drawLivePoster } from "../../lib/recap";
import { useStore } from "../../lib/store";
import type { AppSettings, Face, LiveSummary } from "../../lib/types";
import { draftInputProps, useDraft } from "../../lib/useDraft";
import { cn } from "../../lib/utils";
import { codedWhole } from "../../overlay/code/edit";
import { loadFonts } from "../../overlay/fonts";
import { regionOf, SCENES } from "../chat/look/scenes";
import { ColorRow } from "./ColorRow";
import { lookNotice } from "./lookNotice";
import { PausePicture } from "./PausePicture";
import { useDrawing } from "./useDrawing";

const OverlayPreview = lazy(() => import("../chat/look/OverlayPreview"));

/** One look for the three things viewers get: the pause screen, the chat on it and the image to post. */
export function YourLook({
  settings,
  setSettings,
  live,
  slim,
}: {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  live: boolean;
  slim: boolean;
}) {
  const t = useT();
  const logins = useStore((s) => s.chatLogin);
  const [picked, pick] = useState<Place>("pause");
  const [sketched, sketch] = useState<LookPatch | null>(null);
  const { channelLook } = settings;
  const name = useDraft(channelLook.name ?? "", (typed) =>
    setSettings({ channelLook: withName(channelLook, typed) }),
  );
  useEffect(loadFonts, []);

  const { apart } = channelLook;
  const place = apart ? picked : null;
  const face = apart ? faceAt(settings, picked) : sharedFace(settings);
  const put = (face: Face) => setSettings(withFace(settings, place, face));
  const shown = useMemo(() => {
    const next = { ...settings, ...sketched };
    return { ...next, channelLook: withName(next.channelLook, name.value) };
  }, [settings, sketched, name.value]);
  const pause = useMemo(() => pauseLook(shown, logins), [shown, logins]);
  const poster = useMemo(() => posterLook(shown, logins), [shown, logins]);
  const account = channelName({ ...settings, channelLook: {} }, logins);
  const plain = !PLACES.some(
    (place) => place !== "chat" && isDressed(channelLook, place),
  );

  const reset = () => {
    const { channelLook, overlayLook, overlaySurfaceLooks } = settings;
    setSettings(withoutLook(settings));
    lookNotice(t("overlays.face.reset.done"), t("core.undo"), () =>
      setSettings({ channelLook, overlayLook, overlaySurfaceLooks }),
    );
  };
  const frame = (of: Place) => ({
    label: t(`overlays.face.${of}`),
    on: apart && of === picked,
    onPick: apart ? () => pick(of) : undefined,
  });

  return (
    // The outline of what is chosen needs room on every side.
    <div
      className={cn(
        "-m-1.5 flex min-h-0 flex-1 flex-col overflow-y-auto p-1.5",
        slim ? "gap-3" : "gap-4",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 flex-col rounded-lg bg-surface",
          slim ? "gap-2 p-3" : "gap-3 p-4",
        )}
      >
        <div
          className={cn(
            "flex flex-wrap gap-x-7",
            slim ? "gap-y-2.5" : "gap-y-4",
          )}
        >
          <Field label={t("overlays.face.color")}>
            <div
              role="group"
              aria-label={t("overlays.face.color")}
              className="flex h-10 items-center gap-2.5"
            >
              <ColorRow
                value={face.color}
                onPreview={(color) =>
                  sketch(color ? withFace(settings, place, { color }) : null)
                }
                onChange={(color) => put({ color })}
              />
            </div>
          </Field>
          <Field label={t("overlays.face.letters")}>
            <Choice
              label={t("overlays.face.letters")}
              value={face.letters ?? null}
              onChange={(letters) => put({ letters })}
              options={LETTERS.map((value) => ({
                value,
                label: (
                  <span
                    style={{
                      fontFamily: LETTER_STACK[value],
                      fontSynthesis: "none",
                    }}
                  >
                    {t(`overlays.face.letters.${value}`)}
                  </span>
                ),
              }))}
            />
          </Field>
          <label className="min-w-36 flex-1 text-sm font-semibold text-ink-muted">
            <span className="mb-2 block">{t("overlays.face.name")}</span>
            <Input
              {...draftInputProps(name)}
              maxLength={MAX_CHANNEL_NAME}
              placeholder={account || t("overlays.face.name.none")}
            />
          </label>
        </div>
        <div className="flex min-h-9 items-center gap-2">
          <p className="min-w-0 flex-1 text-sm text-ink-muted">
            {t(apart ? "overlays.face.which" : "overlays.face.hint")}
          </p>
          {!plain && (
            <IconButton label={t("overlays.face.reset")} onClick={reset}>
              <RotateCcw className="size-4" aria-hidden />
            </IconButton>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setSettings(
                apart ? setTogether(settings, picked) : setApart(settings),
              )
            }
          >
            {t(apart ? "overlays.face.together" : "overlays.face.apart")}
          </Button>
        </div>
      </div>
      <div className="min-h-58 flex-1 [container-type:size]">
        <div
          role={apart ? "group" : undefined}
          aria-label={apart ? t("overlays.face.which") : undefined}
          className="flex h-full gap-5"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Frame {...frame("pause")} note={<PauseNote live={live} />}>
              <Pause look={pause ?? null} />
            </Frame>
            <Frame
              {...frame("chat")}
              note={
                codedWhole(shown.overlayCode, "chat") &&
                t("overlays.face.chat.code")
              }
            >
              <Chat settings={shown} />
            </Frame>
          </div>
          <Frame {...frame("poster")} upright>
            <Poster look={poster} />
          </Frame>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span
        aria-hidden
        className="mb-2 block text-sm font-semibold text-ink-muted"
      >
        {label}
      </span>
      {children}
    </div>
  );
}

/** One of the three pictures and what it is; a button while each has a look of its own. */
function Frame({
  label,
  note,
  on,
  upright = false,
  onPick,
  children,
}: {
  label: string;
  note?: ReactNode;
  on?: boolean;
  upright?: boolean;
  onPick?: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <figure
      className={cn(
        "relative flex min-h-0 flex-col gap-1.5",
        // All the height there is but the name under it, in the proportion of a story.
        upright ? "w-[calc((100cqh-1.625rem)*9/16)] shrink-0" : "flex-1",
      )}
    >
      <div
        className={cn(
          "relative min-h-0 flex-1 rounded-lg",
          on && "outline-3 outline-offset-2 outline-brass-text",
        )}
      >
        <div className="absolute inset-0 overflow-hidden rounded-lg bg-night">
          {children}
        </div>
      </div>
      {onPick && (
        <button
          type="button"
          aria-labelledby={id}
          aria-pressed={on}
          onClick={onPick}
          className="absolute inset-0 rounded-lg"
        />
      )}
      <figcaption
        className={cn(
          "flex shrink-0 items-baseline gap-2 text-sm",
          // In a low window the picture gets narrower than its name, which then grows to the left.
          upright && "w-max min-w-full self-end",
        )}
      >
        <span id={id} className="shrink-0 font-semibold">
          {label}
        </span>
        {note && <span className="truncate text-ink-muted">{note}</span>}
      </figcaption>
    </figure>
  );
}

/** The one thing worth knowing about when the pause screen shows up as it is here. */
function PauseNote({ live }: { live: boolean }) {
  const t = useT();
  const [enabled, kind] = useStore(
    useShallow((s) => {
      const { brbEnabled, brbSlateKind } = s.config!.settings;
      return [brbEnabled, brbSlateKind];
    }),
  );
  if (kind !== "auto") return t(`overlays.face.pause.${kind}`);
  if (!enabled) return t("overlays.face.pause.off");
  return live ? t("overlays.face.pause.next") : null;
}

function Pause({ look }: { look: DrawnLook | null }) {
  const t = useT();
  const own = useStore((s) => s.config!.settings.brbSlateKind !== "auto");
  const [picture, setPicture] = useState<string>();
  useEffect(() => {
    if (!own) return;
    let gone = false;
    void api
      .getBrbSlatePreview()
      .catch(() => "")
      .then((next) => gone || setPicture(next));
    return () => {
      gone = true;
    };
  }, [own]);
  if (!own) return <PausePicture look={look} />;
  if (picture === undefined) return null;
  return picture ? (
    <img
      src={`data:image/jpeg;base64,${picture}`}
      alt={t("settings.brb.slate.preview.alt")}
      className="absolute inset-0 size-full bg-black object-contain"
    />
  ) : (
    <ImageIcon
      className="absolute inset-0 m-auto size-8 text-ink-faint"
      aria-hidden
    />
  );
}

/** Near enough to read the messages, and with the proportion of the stream. */
const CLOSE = { width: 1060, height: 596 };

function Chat({ settings }: { settings: AppSettings }) {
  const t = useT();
  return (
    // As wide as its box; what does not fit is cut from the end without messages.
    <div
      className={cn(
        "absolute inset-x-0",
        isAtTop(settings, "chat") ? "top-0" : "bottom-0",
      )}
    >
      <Suspense>
        <OverlayPreview
          surface="chat"
          settings={settings}
          region={regionOf(settings, "chat", CLOSE)}
          picture={SCENES.night}
          closed={
            <p className="absolute inset-0 grid place-items-center bg-night/70 text-sm font-bold text-white">
              {t("overlays.scene.code")}
            </p>
          }
        />
      </Suspense>
    </div>
  );
}

function Poster({ look }: { look: DrawnLook }) {
  const { locale } = useI18n();
  return (
    <I18nProvider language={locale} scope="reports">
      <LastLive look={look} />
    </I18nProvider>
  );
}

const SAMPLE = { peak: 1332, air: 8040, followers: 81 };

/** The image of the last live or, before the first one, of a made-up one. */
function LastLive({ look }: { look: DrawnLook }) {
  const i18n = useI18n();
  const { t } = i18n;
  const targets = useStore((s) => s.config!.targets);
  const [last, setLast] = useState<LiveSummary | null>();
  useEffect(() => {
    let gone = false;
    void api
      .listLives(t)
      .then((lives) =>
        lives
          .filter(wasLive)
          .reduce<LiveSummary | null>(
            (last, live) =>
              last && last.startedAt > live.startedAt ? last : live,
            null,
          ),
      )
      .catch(() => null)
      .then((found) => gone || setLast(found));
    return () => {
      gone = true;
    };
  }, [t]);
  const poster = useMemo(() => {
    if (last === undefined) return null;
    const startedAt = last?.startedAt ?? Date.now();
    return posterOf(
      {
        startedAt,
        platforms: last?.platforms ?? targets.filter(({ enabled }) => enabled),
        summary: last,
        title: last
          ? titleOf(last, startedAt, i18n)
          : t("overlays.face.sample"),
        facts: factsIn(
          last
            ? {
                peak: last.viewers?.peak,
                air: last.airSec,
                followers: last.followersGained,
              }
            : SAMPLE,
        ),
      },
      i18n,
    );
  }, [last, targets, i18n, t]);
  const draw = useCallback(
    (context: CanvasRenderingContext2D) => {
      if (poster) drawLivePoster(context, poster, look, "story");
    },
    [poster, look],
  );
  const [, canvas] = useDrawing(draw, look.letters);
  return (
    <canvas
      ref={canvas}
      {...POSTER_SIZE.story}
      role="img"
      aria-label={t("overlays.face.poster")}
      className="absolute inset-0 size-full"
    />
  );
}
