import { lazy, Suspense, useState } from "react";
import { ChevronDown, FlaskConical, Trash2 } from "lucide-react";
import { Button } from "../../components/ui";
import { rich, useT } from "../../lib/i18n";
import { addressSource, platformNote, presetOf } from "../../lib/platforms";
import { comesWithAccount } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";
import { useReadinessContext } from "../../lib/useReadiness";
import { cn } from "../../lib/utils";
import { hasValidUrl } from "../../lib/validation";
import { DESTINATION_UI } from "../../platforms/destinationUi";
import { AccountBox, KeyBox } from "./KeyBox";
import { MoreSettings } from "./MoreSettings";
import { PictureBox } from "./PictureBox";
import { ServerField } from "./ServerField";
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
  const targets = useStore((s) => s.config!.targets);
  const context = useReadinessContext();
  const [pasting, setPasting] = useState(focused || target.hasKey);
  const [usingKey, setUsingKey] = useState(false);
  const [more, setMore] = useState(false);
  const [framing, setFraming] = useState(false);
  const preset = presetOf(target.platformId);
  const Guide = DESTINATION_UI[target.platformId]?.Guide;
  // Turned off, it still shows what it will have in a live.
  const byAccount = comesWithAccount(
    target,
    targets.map((one) =>
      one.id === target.id ? { ...one, enabled: true } : one,
    ),
    context,
  );
  const reachable = hasValidUrl(target);
  const address = addressSource(preset) === "streamer" && (
    <ServerField
      target={target}
      help={t("platforms.server.withKey")}
      focused={focused}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      {Guide ? (
        <Guide
          target={target}
          pasting={pasting}
          onPaste={() => setPasting(true)}
        >
          {address}
          <KeyBox target={target} signIn={false} focused={focused} />
        </Guide>
      ) : (
        <>
          {!byAccount && !(target.hasKey && reachable) && (
            <p className="text-sm text-ink-muted">
              {platformNote(target.platformId, t)}
            </p>
          )}
          {address}
          {byAccount ? (
            <AccountBox target={target} onUseKey={() => setUsingKey(true)} />
          ) : (
            <KeyBox
              target={target}
              focused={focused || (usingKey && !target.hasKey)}
            />
          )}
        </>
      )}
      <PictureBox target={target} onFrame={() => setFraming(true)} />
      {preset.experimental && (
        <p className="flex items-center gap-2 text-[13px] text-ink-muted">
          <FlaskConical className="size-4 shrink-0" aria-hidden />
          {t("platforms.experimental")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {reachable && <TestServer target={target} />}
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
