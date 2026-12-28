import { Choice } from "../../components/Choice";
import { CopyField, Input } from "../../components/ui";
import { pictureShape } from "../../lib/destinationLine";
import { useT } from "../../lib/i18n";
import { addressSource, presetOf } from "../../lib/platforms";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";
import { draftInputProps, useDraft } from "../../lib/useDraft";
import { ServerField } from "./ServerField";

const LABEL = "text-sm font-semibold";

/** What a platform works well without anyone touching. */
export function MoreSettings({ target }: { target: Target }) {
  const t = useT();
  const updateTarget = useStore((s) => s.updateTarget);
  const name = useDraft(target.name, (next) =>
    updateTarget(target.id, { name: next.trim() }),
  );
  const source = addressSource(presetOf(target.platformId));
  return (
    <div className="flex flex-col gap-5 border-t border-border-soft pt-4">
      <label className="flex max-w-sm flex-col gap-1.5">
        <span className={LABEL}>{t("platforms.name")}</span>
        <Input {...draftInputProps(name)} />
      </label>
      {source === "suggested" && (
        <ServerField target={target} help={t("platforms.server.suggested")} />
      )}
      {source === "fixed" && (
        <div className="flex flex-col gap-1.5">
          <span className={LABEL}>{t("platforms.server.label")}</span>
          <span
            data-selectable
            className="truncate font-mono text-[13px] text-ink-muted"
          >
            {target.ingestUrl}
          </span>
        </div>
      )}
      <PictureSource target={target} />
    </div>
  );
}

function PictureSource({ target }: { target: Target }) {
  const t = useT();
  const ingest = useStore((s) => s.config!.ingest);
  const updateTarget = useStore((s) => s.updateTarget);
  const shape = pictureShape(target);
  if (shape === "landscape") return null;
  const label = t("platforms.picture.from");
  return (
    <div className="flex flex-col gap-2">
      <span className={LABEL}>{label}</span>
      <Choice
        label={label}
        size="sm"
        value={shape === "sent" ? "vertical" : "primary"}
        options={[
          { value: "primary", label: t("platforms.picture.from.mine") },
          { value: "vertical", label: t("platforms.picture.from.canvas") },
        ]}
        onChange={(feed) =>
          updateTarget(target.id, {
            encoding: {
              ...target.encoding,
              sourceFeed: feed === "vertical" ? feed : undefined,
            },
          })
        }
      />
      {shape === "sent" && (
        <div className="mt-1 flex flex-col gap-3">
          <p className="max-w-prose text-sm text-ink-muted">
            {t("platforms.picture.canvas.how")}
          </p>
          <CopyField
            mono
            className="[&>:nth-child(2)]:bg-surface-2"
            label={t("platforms.picture.canvas.server")}
            value={`${ingest.protocol}://${ingest.host}:${ingest.port}/${ingest.app}`}
          />
          <CopyField
            mono
            className="[&>:nth-child(2)]:bg-surface-2"
            label={t("platforms.picture.canvas.key")}
            value={`${ingest.key}_vertical`}
          />
        </div>
      )}
    </div>
  );
}
