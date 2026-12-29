import type { Locale } from "@/lib/i18n";
import { AccountOrKey } from "./account-or-key";
import { AssemblyLine } from "./assembly-line";
import { BitrateRanges } from "./bitrate-ranges";
import { CaptureChoice } from "./capture-choice";
import {
  BackupFile,
  DiagnosticFile,
  LeavingRestream,
  NotCorneta,
  PauseHolds,
  SafeToShow,
  StyleCode,
  VolumeFixes,
  WhatLoginDoes,
} from "./cases";
import { ChatPlaces } from "./chat-places";
import { ClipWindow } from "./clip-window";
import { ComboChain } from "./combo-chain";
import { CopiedOrRedone } from "./copied-or-redone";
import { CopyOrRemake } from "./copy-or-remake";
import { CountByKey } from "./count-by-key";
import { CutInOrder } from "./cut-in-order";
import { BlackWhere, LocalOrCloud, WhichTool } from "./decisions";
import "./drawings.css";
import { DropTimeline } from "./drop-timeline";
import { DualFormat } from "./dual-format";
import { EncodersAt6 } from "./encoders-at-6";
import { FormatsAt6 } from "./formats-at-6";
import { FourColors } from "./four-colors";
import { FourNames } from "./four-names";
import { FpsSideBySide } from "./fps-side-by-side";
import { Hotkeys } from "./hotkeys";
import { HowWeMeasured } from "./how-we-measured";
import {
  InstallBySystem,
  LiveToClip,
  LoginPath,
  PcToPc,
  YoutubeDoesIt,
} from "./in-three-steps";
import {
  FacebookKeyPage,
  InstagramKeyPage,
  KickKeyPage,
  KickMultistreaming,
  TiktokKeyPage,
  TwitchKeyPage,
  YoutubeKeyPage,
} from "./key-pages";
import { KeyPowers } from "./key-powers";
import { Keyframes } from "./keyframes";
import { LostInEncoding, LostInNetwork, LostInRendering } from "./lost-at";
import { MacChip } from "./mac-chip";
import { ObsMixer } from "./obs-mixer";
import { AppPath, ObsPath, TwoChannels } from "./obs-path";
import {
  ObsAudioSettings,
  ObsBrowserSource,
  ObsOutputSettings,
  ObsStats,
  ObsStreamSettings,
  ObsToKick,
  ObsVideoSettings,
  StreamlabsSettings,
} from "./obs-windows";
import { OneChange } from "./one-change";
import { OneChat } from "./one-chat";
import { OneTitle } from "./one-title";
import { OneUploadEach } from "./one-upload-each";
import { OverlayKinds } from "./overlay-kinds";
import { OverlayPath } from "./overlay-path";
import { OverlayPlace } from "./overlay-place";
import { PauseTakeover } from "./pause-takeover";
import { PeakAndAverage } from "./peak-and-average";
import { PhonePath } from "./phone-path";
import { PhoneSafe } from "./phone-safe";
import { PluginVersion } from "./plugin-version";
import { PosterShapes } from "./poster-shapes";
import { PrivateOrPublic } from "./private-or-public";
import { QualityChart } from "./quality-chart";
import { QuestionOnAir, WhoHears } from "./question-ways";
import { ReconnectLine } from "./reconnect-line";
import { RehearsalRoute } from "./rehearsal-route";
import { InstagramOrder, RightOrder } from "./right-order";
import { RulesByPlatform } from "./rules-by-platform";
import { RunAsAdmin } from "./run-as-admin";
import { SameLiveEverywhere } from "./same-live-everywhere";
import { SamePaint } from "./same-paint";
import { SameQuestion } from "./same-question";
import { ScoreLevels } from "./score-levels";
import { ServerAndKey } from "./server-and-key";
import { ShakyInternet } from "./shaky-internet";
import { SmartScreen } from "./smart-screen";
import { SpacePerLive } from "./space-per-live";
import { StaysOnPc } from "./stays-on-pc";
import { SteadyVolume } from "./steady-volume";
import { SwappedKey } from "./swapped-key";
import { ThreeNumbers } from "./three-numbers";
import { TiktokWays } from "./tiktok-ways";
import { TwitchInvite } from "./twitch-invite";
import { TwoDoors } from "./two-doors";
import { TwoGpus } from "./two-gpus";
import { TwoSpeeds } from "./two-speeds";
import { UploadBudget } from "./upload-budget";
import { UploadResults } from "./upload-results";
import { VerticalCrop } from "./vertical-crop";
import { VideosAtOnce } from "./videos-at-once";
import { WaysToMultistream } from "./ways-to-multistream";
import { WhenItBlurs } from "./when-it-blurs";
import { WhereItBreaks } from "./where-it-breaks";
import { WhoCompresses } from "./who-compresses";
import { WhoFellTogether } from "./who-fell-together";
import { WhoItTalksTo } from "./who-it-talks-to";
import { WindowModes } from "./window-modes";
import { YourScreen } from "./your-screen";

export const DRAWINGS = {
  "account-or-key": AccountOrKey,
  "app-path": AppPath,
  "assembly-line": AssemblyLine,
  "backup-file": BackupFile,
  "bitrate-ranges": BitrateRanges,
  "black-where": BlackWhere,
  "capture-choice": CaptureChoice,
  "chat-places": ChatPlaces,
  "clip-window": ClipWindow,
  "combo-chain": ComboChain,
  "copied-or-redone": CopiedOrRedone,
  "copy-or-remake": CopyOrRemake,
  "count-by-key": CountByKey,
  "cut-in-order": CutInOrder,
  "diagnostic-file": DiagnosticFile,
  "drop-timeline": DropTimeline,
  "dual-format": DualFormat,
  "encoders-at-6": EncodersAt6,
  "facebook-key-page": FacebookKeyPage,
  "formats-at-6": FormatsAt6,
  "four-colors": FourColors,
  "four-names": FourNames,
  "fps-side-by-side": FpsSideBySide,
  hotkeys: Hotkeys,
  "how-we-measured": HowWeMeasured,
  "install-by-system": InstallBySystem,
  "instagram-key-page": InstagramKeyPage,
  "instagram-order": InstagramOrder,
  "key-powers": KeyPowers,
  keyframes: Keyframes,
  "kick-key-page": KickKeyPage,
  "kick-multistreaming": KickMultistreaming,
  "leaving-restream": LeavingRestream,
  "live-to-clip": LiveToClip,
  "local-or-cloud": LocalOrCloud,
  "login-path": LoginPath,
  "lost-in-encoding": LostInEncoding,
  "lost-in-network": LostInNetwork,
  "lost-in-rendering": LostInRendering,
  "mac-chip": MacChip,
  "not-corneta": NotCorneta,
  "obs-audio-settings": ObsAudioSettings,
  "obs-browser-source": ObsBrowserSource,
  "obs-mixer": ObsMixer,
  "obs-output-settings": ObsOutputSettings,
  "obs-path": ObsPath,
  "obs-stats": ObsStats,
  "obs-stream-settings": ObsStreamSettings,
  "obs-to-kick": ObsToKick,
  "obs-video-settings": ObsVideoSettings,
  "one-change": OneChange,
  "one-chat": OneChat,
  "one-title": OneTitle,
  "one-upload-each": OneUploadEach,
  "overlay-kinds": OverlayKinds,
  "overlay-path": OverlayPath,
  "overlay-place": OverlayPlace,
  "pause-holds": PauseHolds,
  "pause-takeover": PauseTakeover,
  "pc-to-pc": PcToPc,
  "peak-and-average": PeakAndAverage,
  "phone-path": PhonePath,
  "phone-safe": PhoneSafe,
  "plugin-version": PluginVersion,
  "poster-shapes": PosterShapes,
  "private-or-public": PrivateOrPublic,
  "quality-chart": QualityChart,
  "question-on-air": QuestionOnAir,
  "reconnect-line": ReconnectLine,
  "rehearsal-route": RehearsalRoute,
  "right-order": RightOrder,
  "rules-by-platform": RulesByPlatform,
  "run-as-admin": RunAsAdmin,
  "safe-to-show": SafeToShow,
  "same-live-everywhere": SameLiveEverywhere,
  "same-paint": SamePaint,
  "same-question": SameQuestion,
  "score-levels": ScoreLevels,
  "server-and-key": ServerAndKey,
  "shaky-internet": ShakyInternet,
  "smart-screen": SmartScreen,
  "space-per-live": SpacePerLive,
  "stays-on-pc": StaysOnPc,
  "steady-volume": SteadyVolume,
  "streamlabs-settings": StreamlabsSettings,
  "style-code": StyleCode,
  "swapped-key": SwappedKey,
  "three-numbers": ThreeNumbers,
  "tiktok-key-page": TiktokKeyPage,
  "tiktok-ways": TiktokWays,
  "twitch-invite": TwitchInvite,
  "twitch-key-page": TwitchKeyPage,
  "two-channels": TwoChannels,
  "two-doors": TwoDoors,
  "two-gpus": TwoGpus,
  "two-speeds": TwoSpeeds,
  "upload-budget": UploadBudget,
  "upload-results": UploadResults,
  "vertical-crop": VerticalCrop,
  "videos-at-once": VideosAtOnce,
  "volume-fixes": VolumeFixes,
  "ways-to-multistream": WaysToMultistream,
  "what-login-does": WhatLoginDoes,
  "when-it-blurs": WhenItBlurs,
  "where-it-breaks": WhereItBreaks,
  "which-tool": WhichTool,
  "who-compresses": WhoCompresses,
  "who-fell-together": WhoFellTogether,
  "who-hears": WhoHears,
  "who-it-talks-to": WhoItTalksTo,
  "window-modes": WindowModes,
  "your-screen": YourScreen,
  "youtube-does-it": YoutubeDoesIt,
  "youtube-key-page": YoutubeKeyPage,
} as const;

/** A drawing made in code, with its words in the language of the page. */
export function Drawing({ locale, name }: { locale: Locale; name?: string }) {
  if (!name || !Object.hasOwn(DRAWINGS, name)) {
    throw new Error(`Drawing does not exist: ${name ?? "missing"}`);
  }
  const Picture = DRAWINGS[name as keyof typeof DRAWINGS];
  return (
    <figure className="drawing">
      <Picture locale={locale} />
    </figure>
  );
}
