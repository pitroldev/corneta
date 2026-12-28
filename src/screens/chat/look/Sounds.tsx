import { FileAudio, Play, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useT } from "../../../lib/i18n";
import { ignoreSecondClick } from "../../../lib/secondClick";
import { toast } from "../../../lib/toast";
import { cn, errMsg } from "../../../lib/utils";
import { mediaKind, type OwnFile } from "../../../overlay/media";
import { forgetFile, keepFile } from "../../../overlay/rules";
import {
  isMade,
  playAddress,
  playSound,
  soundFile,
  SOUND_IDS,
  type SoundChoice,
} from "../../../overlay/sounds";
import { Field, Group, GroupTitle, Switch } from "./controls";
import { SettingAmount } from "./Options";
import { useStudio } from "./studio";

let stop = () => {};

/** Lets the streamer hear a sound here, without sending anything to OBS. */
export async function hear(sound: SoundChoice, volume: number): Promise<void> {
  stop();
  stop = () => {};
  if (isMade(sound)) return playSound(sound, volume);
  const blob = await api.overlayMedia(soundFile(sound)!).catch(() => null);
  if (blob)
    stop = playAddress(URL.createObjectURL(blob), volume, URL.revokeObjectURL);
}

const own = (file: string): SoundChoice => `file:${file}`;
export const ownSounds = (files: readonly OwnFile[]) =>
  files.filter(({ file }) => mediaKind(file) === "audio");

/** Asks for a sound of the streamer and hands it over already copied into Corneta. */
export function useOwnSound(
  onPicked: (sound: SoundChoice, file: OwnFile) => void,
) {
  const [asking, setAsking] = useState(false);
  const pick = async () => {
    setAsking(true);
    try {
      const file = await api.overlayMediaPick(true);
      if (file) onPicked(own(file.file), file);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAsking(false);
    }
  };
  return { asking, pick };
}

function Sound({
  name,
  on,
  onPick,
  onForget,
}: {
  name: string;
  on: boolean;
  onPick: () => void;
  onForget?: () => void;
}) {
  const t = useT();
  return (
    <li className="relative">
      <button
        type="button"
        aria-pressed={on}
        data-on-brass={on ? "" : undefined}
        title={t("look.sound.play", { name })}
        onClick={onPick}
        className={cn(
          "flex h-10 w-full items-center gap-1.5 rounded-md px-2 text-left text-[13px] font-bold transition-colors",
          on
            ? "bg-brass text-brass-ink"
            : "bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink",
          onForget && "pr-9",
        )}
      >
        <Play className="size-3.5 shrink-0 fill-current" aria-hidden />
        <span className="truncate">{name}</span>
      </button>
      {onForget && (
        <button
          type="button"
          aria-label={t("look.sound.forget", { name })}
          onClick={onForget}
          className={cn(
            "absolute right-1 top-1 grid size-8 place-items-center rounded-sm",
            on ? "text-brass-ink" : "text-ink-faint hover:text-bad",
          )}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      )}
    </li>
  );
}

const LIST = "grid grid-cols-2 gap-1.5";

export function SoundSection() {
  const t = useT();
  const { settings, save } = useStudio();
  const {
    overlaySound: on,
    overlayAlertSound: chosen,
    overlayAlertVolume: volume,
    overlayMedia: files,
  } = settings;
  const mine = ownSounds(files);
  const { asking, pick } = useOwnSound((sound, file) => {
    save({ overlayAlertSound: sound, overlayMedia: keepFile(settings, file) });
    void hear(sound, volume);
  });
  const choose = (sound: SoundChoice) => {
    if (sound !== chosen) save({ overlayAlertSound: sound });
    void hear(sound, volume);
  };
  return (
    <>
      <Group>
        <Switch
          label={t("look.sound.on")}
          on={on}
          onChange={(next) => save({ overlaySound: next })}
        />
        {on && (
          <SettingAmount
            label={t("look.sound.volume")}
            value={volume}
            min={0}
            max={100}
            step={5}
            text={(n) => `${n}%`}
            patch={(n) => ({ overlayAlertVolume: n })}
          />
        )}
      </Group>
      {on && (
        <Group>
          <Field label={t("look.sound.which")}>
            <ul className={LIST}>
              {SOUND_IDS.map((id) => (
                <Sound
                  key={id}
                  name={t(`look.sound.id.${id}`)}
                  on={chosen === id}
                  onPick={() => choose(id)}
                />
              ))}
            </ul>
          </Field>
          {mine.length > 0 && (
            <>
              <GroupTitle>{t("look.sound.mine")}</GroupTitle>
              <ul className="flex flex-col gap-1.5">
                {mine.map(({ file, name }) => (
                  <Sound
                    key={file}
                    name={name}
                    on={chosen === own(file)}
                    onPick={() => choose(own(file))}
                    onForget={() => {
                      ignoreSecondClick();
                      save(forgetFile(settings, file));
                    }}
                  />
                ))}
              </ul>
            </>
          )}
          <Button size="sm" loading={asking} onClick={() => void pick()}>
            {!asking && <FileAudio className="size-4" aria-hidden />}
            {t("look.sound.own")}
          </Button>
        </Group>
      )}
    </>
  );
}
