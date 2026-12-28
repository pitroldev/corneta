import { useEffect } from "react";
import { useT } from "../../lib/i18n";
import type { AppSettings } from "../../lib/types";
import { change, reset } from "../../overlay/edit";
import {
  fontById,
  fontStack,
  loadFonts,
  localFamily,
} from "../../overlay/fonts";
import type { Look, LookKey } from "../../overlay/options";
import { wornLook } from "../../overlay/settings";
import { Chip } from "../chat/look/controls";
import { Row } from "./rows";

const LETTERS = { base: "", round: "fredoka", pixel: "pixelify-sans" };
const FILLS: Record<"box" | "none" | "balloon" | "band", Look> = {
  box: { shape: "box" },
  none: { shape: "none" },
  balloon: {
    shape: "balloon",
    fill: "accent",
    tone: 60,
    opacity: 100,
    border: 2,
    radius: 14,
  },
  band: {
    shape: "band",
    fill: "dark",
    opacity: 82,
    border: 7,
    borderSide: "left",
  },
};
/** Everything one of the backgrounds above sets, so none keeps a piece of the one before it. */
const FILL_KEYS = [
  ...new Set(Object.values(FILLS).flatMap(Object.keys)),
] as LookKey[];

const keysOf = <T extends object>(from: T) => Object.keys(from) as (keyof T)[];

/** Letters and background of the chat, for who wants to change one thing about a style. */
export function ChatLook({
  settings,
  setSettings,
  onEditor,
}: {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  onEditor: () => void;
}) {
  const t = useT();
  useEffect(loadFonts, []);
  const look = wornLook(settings, "chat");
  const listed = Object.values(LETTERS).includes(look.font);
  return (
    <>
      <Row label={t("chat.look.letters")}>
        <span
          role="group"
          aria-label={t("chat.look.letters")}
          className="flex flex-wrap justify-end gap-1"
        >
          {keysOf(LETTERS).map((name) => (
            <Chip
              key={name}
              on={look.font === LETTERS[name]}
              className="px-2"
              style={{ fontFamily: fontStack(LETTERS[name]) }}
              onClick={() =>
                setSettings(change(settings, "chat", { font: LETTERS[name] }))
              }
            >
              {t(`chat.look.letters.${name}`)}
            </Chip>
          ))}
          {!listed && (
            <Chip
              on
              className="px-2"
              style={{ fontFamily: fontStack(look.font) }}
              onClick={onEditor}
            >
              {fontById(look.font)?.name ?? localFamily(look.font)}
            </Chip>
          )}
        </span>
      </Row>
      <Row label={t("chat.look.fill")}>
        <span
          role="group"
          aria-label={t("chat.look.fill")}
          className="flex flex-wrap justify-end gap-1"
        >
          {keysOf(FILLS).map((name) => (
            <Chip
              key={name}
              on={look.shape === FILLS[name].shape}
              className="px-2"
              onClick={() => {
                const bare = reset(settings, "chat", FILL_KEYS);
                setSettings(
                  change({ ...settings, ...bare }, "chat", FILLS[name]),
                );
              }}
            >
              {t(`chat.look.fill.${name}`)}
            </Chip>
          ))}
        </span>
      </Row>
    </>
  );
}
