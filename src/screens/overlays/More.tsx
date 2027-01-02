import { Tv2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { isOn } from "../../lib/overlayParts";
import { allFollow, followChat, leaveChat } from "../../lib/overlayStyles";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { AppSettings } from "../../lib/types";
import { useConfirm } from "../../lib/useConfirm";
import { errMsg } from "../../lib/utils";
import { codedWhole } from "../../overlay/code/edit";
import { follows } from "../../overlay/edit";
import type { Surface } from "../../overlay/look";
import type { OtherSurface } from "../../overlay/saved";
import { OTHER_SURFACES } from "../../overlay/settings";
import { ChatLook } from "./ChatLook";
import { CounterKeys, CounterList } from "./Counters";
import { CopyAddress, PutOverlayInScene } from "./ObsAction";
import {
  HIGHLIGHT_THEMES,
  HIGHLIGHT_TIMES,
  optionsIn,
  POSITIONS,
  SIZES,
} from "./options";
import { AmountRow, PickRow, SwitchRow } from "./rows";
import { StreamChats } from "./StreamChats";
import type { OverlayPages } from "./useOverlayPages";

const seconds = (n: number) => `${n} s`;

interface Props {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  /** Shows a change on the picture before it is saved. */
  sketch: (patch: Partial<AppSettings> | null) => void;
  onEditor: () => void;
}

/** Everything about one overlay that is not worth a place on the screen all the time. */
export function More({
  surface,
  pages,
  waiting,
  ...props
}: Props & { surface: Surface; pages: OverlayPages; waiting: boolean }) {
  const Settings = SETTINGS[surface];
  return (
    <div className="flex flex-col gap-3">
      <Settings {...props} />
      <div className="-ml-3 flex flex-wrap gap-1">
        {surface !== "counter" && (
          <SendTest
            surface={surface}
            settings={props.settings}
            waiting={waiting}
          />
        )}
        <PutOverlayInScene surface={surface} pages={pages} />
        <CopyAddress surface={surface} info={pages.info} />
      </div>
    </div>
  );
}

const Columns = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-x-8 @min-[640px]:grid-cols-2">{children}</div>
);

function Position({
  surface,
  value,
  onChange,
}: {
  surface: Surface;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  return (
    <PickRow
      label={t("chat.overlay.opt.position")}
      value={value}
      options={optionsIn(POSITIONS[surface], t)}
      onChange={onChange}
    />
  );
}

/** An overlay with a style of its own can go back to the chat's. */
function LikeTheChat({
  surface,
  settings,
  setSettings,
}: Pick<Props, "settings" | "setSettings"> & { surface: OtherSurface }) {
  const t = useT();
  if (codedWhole(settings.overlayCode, surface)) return null;
  return (
    <SwitchRow
      label={t("overlays.more.likeChat")}
      on={follows(settings, surface)}
      onChange={(on) =>
        setSettings((on ? followChat : leaveChat)(settings, [surface]))
      }
    />
  );
}

function ChatSettings({ settings, setSettings, sketch, onEditor }: Props) {
  const t = useT();
  return (
    <>
      <Columns>
        <Position
          surface="chat"
          value={settings.overlayChatPosition || "bottom"}
          onChange={(value) => setSettings({ overlayChatPosition: value })}
        />
        <AmountRow
          label={t("chat.overlay.opt.fontSize")}
          value={settings.overlayChatSize}
          min={12}
          max={40}
          text={(n) => `${n} px`}
          onPreview={(size) =>
            sketch(size === null ? null : { overlayChatSize: size })
          }
          onChange={(size) => setSettings({ overlayChatSize: size })}
        />
        <AmountRow
          label={t("chat.overlay.opt.maxMessages")}
          value={settings.overlayChatMax}
          min={3}
          max={30}
          text={String}
          onPreview={(max) =>
            sketch(max === null ? null : { overlayChatMax: max })
          }
          onChange={(max) => setSettings({ overlayChatMax: max })}
        />
        <AmountRow
          label={t("chat.overlay.opt.fade")}
          value={settings.overlayChatFadeSecs}
          min={0}
          max={60}
          text={(n) => (n ? seconds(n) : t("chat.overlay.opt.fade.never"))}
          onChange={(secs) => setSettings({ overlayChatFadeSecs: secs })}
        />
        {!codedWhole(settings.overlayCode, "chat") && (
          <ChatLook
            settings={settings}
            setSettings={setSettings}
            onEditor={onEditor}
          />
        )}
        <SwitchRow
          label={t("chat.overlay.opt.badges")}
          on={settings.overlayChatBadges}
          onChange={(on) => setSettings({ overlayChatBadges: on })}
        />
        <SwitchRow
          label={t("chat.overlay.opt.platformIcon")}
          on={settings.overlayChatPlatform}
          onChange={(on) => setSettings({ overlayChatPlatform: on })}
        />
        <SwitchRow
          label={t("chat.overlay.opt.hideCommands")}
          on={settings.overlayChatHideCommands}
          onChange={(on) => setSettings({ overlayChatHideCommands: on })}
        />
        <SwitchRow
          label={t("overlays.more.everyone")}
          on={allFollow(settings)}
          onChange={(on) =>
            setSettings((on ? followChat : leaveChat)(settings, OTHER_SURFACES))
          }
        />
      </Columns>
      <StreamChats settings={settings} setSettings={setSettings} />
    </>
  );
}

function AlertSettings({ settings, setSettings }: Props) {
  const t = useT();
  return (
    <Columns>
      <Position
        surface="alerts"
        value={settings.overlayPosition || "top"}
        onChange={(value) => setSettings({ overlayPosition: value })}
      />
      <SwitchRow
        label={t("chat.overlay.opt.sound")}
        on={settings.overlaySound}
        onChange={(on) => setSettings({ overlaySound: on })}
      />
      <PickRow
        label={t("chat.overlay.opt.size")}
        value={settings.overlayScale || "md"}
        options={optionsIn(SIZES, t)}
        onChange={(value) => setSettings({ overlayScale: value })}
      />
      <SwitchRow
        label={t("chat.overlay.opt.follows")}
        on={settings.overlayShowFollows}
        onChange={(on) => setSettings({ overlayShowFollows: on })}
      />
      <AmountRow
        label={t("chat.overlay.opt.duration")}
        value={settings.overlayDurationSecs}
        min={3}
        max={15}
        text={seconds}
        onChange={(secs) => setSettings({ overlayDurationSecs: secs })}
      />
      <LikeTheChat
        surface="alerts"
        settings={settings}
        setSettings={setSettings}
      />
    </Columns>
  );
}

function HighlightSettings({ settings, setSettings }: Props) {
  const t = useT();
  const secs = String(settings.overlayHighlightDurationSecs ?? 0);
  const times = optionsIn(HIGHLIGHT_TIMES, t);
  return (
    <Columns>
      <Position
        surface="highlight"
        value={settings.overlayHighlightPosition || "bottom"}
        onChange={(value) => setSettings({ overlayHighlightPosition: value })}
      />
      <PickRow
        label={t("chat.overlay.opt.theme")}
        value={settings.overlayHighlightTheme || "dark"}
        options={optionsIn(HIGHLIGHT_THEMES, t)}
        onChange={(value) =>
          setSettings({
            overlayHighlightTheme: value === "light" ? "light" : "dark",
          })
        }
      />
      <PickRow
        label={t("chat.overlay.opt.duration")}
        value={secs}
        // The editor can choose any number of seconds.
        options={
          times.some(({ value }) => value === secs)
            ? times
            : [...times, { value: secs, label: `${secs} s` }]
        }
        onChange={(value) =>
          setSettings({ overlayHighlightDurationSecs: Number(value) })
        }
      />
      <LikeTheChat
        surface="highlight"
        settings={settings}
        setSettings={setSettings}
      />
    </Columns>
  );
}

function CounterSettings({ settings, setSettings }: Props) {
  const t = useT();
  return (
    <>
      <CounterList settings={settings} setSettings={setSettings} />
      <Columns>
        <Position
          surface="counter"
          value={settings.overlayCounterPosition}
          onChange={(value) => setSettings({ overlayCounterPosition: value })}
        />
        <LikeTheChat
          surface="counter"
          settings={settings}
          setSettings={setSettings}
        />
        <PickRow
          label={t("chat.overlay.opt.size")}
          value={settings.overlayCounterScale}
          options={optionsIn(SIZES, t)}
          onChange={(value) => setSettings({ overlayCounterScale: value })}
        />
        <CounterKeys settings={settings} />
      </Columns>
    </>
  );
}

const SETTINGS = {
  chat: ChatSettings,
  alerts: AlertSettings,
  highlight: HighlightSettings,
  counter: CounterSettings,
};

const TESTS = {
  alerts: () => api.overlayTest(),
  chat: () => api.overlayChatTest(),
  highlight: () => api.overlayHighlightTest(),
};

/** Sends an example to OBS; the counter always has its real number there. */
function SendTest({
  surface,
  settings,
  waiting,
}: {
  surface: keyof typeof TESTS;
  settings: AppSettings;
  waiting: boolean;
}) {
  const t = useT();
  const live = useStore(
    (s) => s.snapshot.state === "live" || s.snapshot.state === "starting",
  );
  const step = useConfirm(5000, { resetKey: surface });
  const on = isOn(settings, surface);
  const name = t(`chat.overlay.block.${surface}`);
  const send = () => {
    // The whole audience would see it.
    if (live && !step.confirm()) return;
    TESTS[surface]().then(
      () => toast.success(t(`chat.overlay.test.${surface}`)),
      (error: unknown) => toast.error(errMsg(error)),
    );
  };
  return (
    <Button
      size="sm"
      variant={step.armed ? "danger" : "ghost"}
      disabled={!on || waiting}
      title={
        !on
          ? t("overlays.test.off", { name })
          : waiting
            ? t(live ? "overlays.air.first" : "overlays.air.first.off")
            : undefined
      }
      onClick={send}
    >
      <Tv2 className="size-4" aria-hidden />
      {t(step.armed ? "overlays.test.live" : "overlays.test")}
    </Button>
  );
}
