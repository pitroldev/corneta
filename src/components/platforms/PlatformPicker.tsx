import { m } from "framer-motion";
import { X } from "lucide-react";
import { useT } from "../../lib/i18n";
import {
  PLATFORM_LIST,
  platformName,
  platformNote,
  platformTagline,
} from "../../lib/platforms";
import { EMPTY_TARGETS, useStore } from "../../lib/store";
import type { PlatformId } from "../../lib/types";
import { Modal } from "../Modal";
import { Badge, Button, ExperimentalBadge, PlatformGlyph } from "../ui";

/** Every platform Corneta can send to, for adding one to the list. */
export function PlatformPicker({
  onPick,
  onClose,
}: {
  onPick: (id: PlatformId) => void;
  onClose: () => void;
}) {
  const t = useT();
  const targets = useStore((s) => s.config?.targets ?? EMPTY_TARGETS);
  const countOf = (id: PlatformId) =>
    targets.filter((tg) => tg.platformId === id).length;
  const main = PLATFORM_LIST.filter((p) => !p.experimental);
  const experimental = PLATFORM_LIST.filter((p) => p.experimental);

  const option = (p: (typeof PLATFORM_LIST)[number], i: number) => (
    <m.button
      key={p.id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.025 }}
      onClick={() => onPick(p.id)}
      title={platformNote(p.id, t)}
      className="flex items-center gap-3 rounded-md bg-surface-2 p-3 text-left transition hover:-translate-y-0.5 hover:bg-surface-3"
    >
      <PlatformGlyph id={p.id} size={38} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display font-bold">
          {platformName(p.id, t)}
        </span>
        <span className="mt-0.5 block text-xs font-medium text-ink-faint">
          {platformTagline(p.id, t)}
        </span>
      </span>
      {countOf(p.id) > 0 && (
        <Badge tone="neutral" className="shrink-0 self-start">
          {countOf(p.id) > 1
            ? t("platforms.picker.alreadyCount", { n: countOf(p.id) })
            : t("platforms.picker.already")}
        </Badge>
      )}
    </m.button>
  );

  return (
    <Modal
      title={t("platforms.picker.title")}
      onClose={onClose}
      className="max-w-2xl rounded-xl bg-surface p-5 pop"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 id="picker-title" className="text-xl">
          {t("platforms.picker.title")}
        </h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label={t("encoding.close")}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">{main.map(option)}</div>
      {experimental.length > 0 && (
        <>
          <div className="mb-2 mt-5 flex items-center gap-2">
            <ExperimentalBadge />
            <span className="text-xs text-ink-faint">
              {t("platforms.picker.experimental")}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {experimental.map((p, i) => option(p, main.length + i))}
          </div>
        </>
      )}
    </Modal>
  );
}
