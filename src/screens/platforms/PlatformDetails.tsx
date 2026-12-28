import { lazy, Suspense, useState } from "react";
import { ChevronDown, FlaskConical, Trash2 } from "lucide-react";
import { Button } from "../../components/ui";
import { rich, useT } from "../../lib/i18n";
import { presetOf } from "../../lib/platforms";
import type { Target } from "../../lib/types";
import { cn } from "../../lib/utils";
import { hasValidUrl } from "../../lib/validation";
import { MoreSettings } from "./MoreSettings";
import { PictureBox } from "./PictureBox";
import { PlatformAccess } from "./PlatformAccess";
import { TestServer } from "./TestServer";

const ReframeEditor = lazy(() =>
  import("../../components/ReframeEditor").then((m) => ({
    default: m.ReframeEditor,
  })),
);

export function PlatformDetails({
  target,
  name,
  focused,
  onRemove,
}: {
  target: Target;
  name: string;
  /** The streamer was sent here to fill in what is missing. */
  focused: boolean;
  onRemove: () => void;
}) {
  const t = useT();
  const [more, setMore] = useState(false);
  const [framing, setFraming] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <PlatformAccess target={target} focused={focused} />
      <PictureBox target={target} onFrame={() => setFraming(true)} />
      {presetOf(target.platformId).experimental && (
        <p className="flex items-center gap-2 text-[13px] text-ink-muted">
          <FlaskConical className="size-4 shrink-0" aria-hidden />
          {t("platforms.experimental")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {hasValidUrl(target) && <TestServer target={target} />}
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          {t("platforms.more")}
          <ChevronDown
            className={cn("size-4 transition-transform", more && "rotate-180")}
            aria-hidden
          />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto hover:text-bad"
          onClick={onRemove}
        >
          <Trash2 className="size-4" aria-hidden />
          <span className="flex items-baseline gap-1">
            {rich(t, "platforms.remove", {
              name: <span className="max-w-44 truncate">{name}</span>,
            })}
          </span>
        </Button>
      </div>
      {more && <MoreSettings target={target} />}
      {framing && (
        // The nearest boundary covers the whole screen, which would blink while the editor loads.
        <Suspense fallback={null}>
          <ReframeEditor target={target} onClose={() => setFraming(false)} />
        </Suspense>
      )}
    </div>
  );
}
