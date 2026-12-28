import { Input } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";
import { draftInputProps, useDraft } from "../../lib/useDraft";
import {
  hasValidUrl,
  isUrlInvalid,
  sanitizeIngestUrl,
} from "../../lib/validation";

/** Where the live of this platform is sent to. */
export function ServerField({
  target,
  help,
  focused = false,
}: {
  target: Target;
  help: string;
  /** The streamer came to fill in what is missing, which may be this. */
  focused?: boolean;
}) {
  const t = useT();
  const updateTarget = useStore((s) => s.updateTarget);
  const draft = useDraft(
    // A new destination may hold only the scheme, which would read as something typed.
    /^rtmps?:\/\/$/i.test(target.ingestUrl) ? "" : target.ingestUrl,
    (ingestUrl) => updateTarget(target.id, { ingestUrl }),
    sanitizeIngestUrl,
  );
  // Judges what is being typed; the store only gets it when the edit ends.
  const invalid = isUrlInvalid({ ...target, ingestUrl: draft.value });
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold">
        {t("platforms.server.label")}
        <span className="text-[13px] font-normal text-ink-muted">{help}</span>
      </span>
      <Input
        {...draftInputProps(draft)}
        placeholder={t("platforms.server.placeholder")}
        invalid={invalid}
        spellCheck={false}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- It opened for this.
        autoFocus={focused && !hasValidUrl(target)}
      />
      {invalid && (
        <span role="alert" className="text-[13px] font-semibold text-bad">
          {t("platforms.server.invalid")}
        </span>
      )}
    </label>
  );
}
