import {
  AppWindow,
  Gamepad2,
  LogOut,
  PictureInPicture2,
  type LucideIcon,
} from "lucide-react";
import { IS_WINDOWS } from "../../lib/api/runtime";
import { useT } from "../../lib/i18n";
import { shortcutLabel } from "../../lib/shortcuts";
import { cn } from "../../lib/utils";

const ROW = "grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3";

function Way({
  icon: Icon,
  label,
  shortcut,
  how,
}: {
  icon: LucideIcon;
  label: string;
  shortcut: string;
  how?: string;
}) {
  return (
    <div className={ROW}>
      <Icon
        className={cn(
          "size-5 justify-self-center",
          shortcut ? "my-1 text-ink-muted" : "text-brass",
        )}
      />
      <div className="flex flex-wrap justify-between gap-x-5">
        <b className={cn("font-semibold", shortcut && "leading-7")}>{label}</b>
        {shortcut && (
          <kbd className="flex flex-wrap gap-1">
            {shortcutLabel(shortcut)
              .split("+")
              .map((key) => (
                <kbd
                  key={key}
                  className="grid h-7 min-w-7 place-items-center rounded-sm border-b-3 border-black/35 bg-brass px-1.5 font-display leading-none font-bold text-brass-ink"
                >
                  {key}
                </kbd>
              ))}
          </kbd>
        )}
      </div>
      {how && (
        <p
          className={cn(
            "col-start-2 mt-0.5 text-balance text-ink-muted",
            shortcut && "text-xs",
          )}
        >
          {how}
        </p>
      )}
    </div>
  );
}

/** Read at a glance while a game runs: one thing per line, and only what to press is bright. */
export function GameNotice({
  shortcut,
  cornerShortcut,
  draggable,
  fontSize,
}: {
  shortcut: string;
  cornerShortcut: string;
  /** Whether the chat goes to where the streamer drags its window. */
  draggable: boolean;
  /** The size of the messages, which the notice follows. */
  fontSize: number;
}) {
  const t = useT();
  // Drawn for messages at their usual 14 px. Past 20 px it would leave no room for them.
  const zoom = Math.min(Math.max(fontSize, 14), 20) / 14;
  return (
    <div
      role="status"
      style={{ zoom }}
      className="flex w-fit max-w-full flex-col gap-3 rounded-lg bg-night p-3 text-sm text-ink"
    >
      <div className={cn(ROW, "items-center")}>
        <span className="brand-tile brand-tile--small grid size-9 place-items-center rounded-md bg-brass text-brass-ink">
          <Gamepad2 className="size-5.5" />
        </span>
        <div>
          <b className="display block text-lg">{t("chat.game.on")}</b>
          <p className="text-ink-muted">{t("chat.game.clicks")}</p>
        </div>
      </div>
      <Way
        icon={LogOut}
        label={t("chat.game.leave")}
        shortcut={shortcut}
        how={t(
          // Only the taskbar of Windows lists a window that is over a game.
          IS_WINDOWS
            ? shortcut
              ? "chat.game.taskbar.or"
              : "chat.game.taskbar"
            : shortcut
              ? "chat.game.button.or"
              : "chat.game.button",
        )}
      />
      {(cornerShortcut || draggable) && (
        <Way
          icon={PictureInPicture2}
          label={t(cornerShortcut ? "chat.game.corner" : "chat.game.move")}
          shortcut={cornerShortcut}
          how={cornerShortcut ? undefined : t("chat.game.move.how")}
        />
      )}
      {!IS_WINDOWS && (
        <Way
          icon={AppWindow}
          label={t("chat.game.capture")}
          shortcut=""
          how={t("chat.game.capture.how")}
        />
      )}
    </div>
  );
}
