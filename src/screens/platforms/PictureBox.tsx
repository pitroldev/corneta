import { Crop } from "lucide-react";
import { Button } from "../../components/ui";
import { pictureShape } from "../../lib/destinationLine";
import { useI18n } from "../../lib/i18n";
import type { Target } from "../../lib/types";

/** What of the stream a phone shows, for a platform that takes a vertical picture. */
export function PictureBox({
  target,
  onFrame,
}: {
  target: Target;
  onFrame: () => void;
}) {
  const { t, tp } = useI18n();
  const shape = pictureShape(target);
  if (shape === "landscape") return null;
  const scenes = target.encoding.sceneReframes?.length ?? 0;
  return (
    <div className="flex min-h-[52px] items-center gap-3 rounded-md bg-surface-2 py-1.5 pl-4 pr-2">
      <span
        aria-hidden
        className="flex h-9 w-5 shrink-0 flex-col gap-0.5 rounded-[3px] bg-surface-3 p-0.5"
      >
        {shape === "split" && (
          <span className="h-[34%] rounded-[1px] bg-ink-muted" />
        )}
        <span className="flex-1 rounded-[1px] bg-ink-faint" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">{t(`platforms.picture.${shape}`)}</span>
        {shape !== "sent" && scenes > 0 && (
          <span className="block text-[13px] text-ink-muted">
            {tp("platforms.picture.scenes", scenes)}
          </span>
        )}
      </span>
      {shape !== "sent" && (
        <Button size="sm" className="bg-surface-3" onClick={onFrame}>
          <Crop className="size-3.5" /> {t("platforms.picture.frame")}
        </Button>
      )}
    </div>
  );
}
