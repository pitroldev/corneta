import { useState } from "react";
import { useT } from "../../lib/i18n";
import { addressSource, platformNote, presetOf } from "../../lib/platforms";
import { comesWithAccount } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";
import { useReadinessContext } from "../../lib/useReadiness";
import { hasValidUrl } from "../../lib/validation";
import { DESTINATION_UI } from "../../platforms/destinationUi";
import { AccountBox, KeyBox } from "./KeyBox";
import { ServerField } from "./ServerField";

/** What lets Corneta send to a platform: its account, or its address and key. */
export function PlatformAccess({
  target,
  focused = false,
}: {
  target: Target;
  /** The streamer came to fill in what is missing. */
  focused?: boolean;
}) {
  const t = useT();
  const targets = useStore((s) => s.config!.targets);
  const context = useReadinessContext();
  const [pasting, setPasting] = useState(focused || target.hasKey);
  const [usingKey, setUsingKey] = useState(false);
  const Guide = DESTINATION_UI[target.platformId]?.Guide;
  // Turned off, it still shows what it will have in a live.
  const byAccount = comesWithAccount(
    target,
    targets.map((one) =>
      one.id === target.id ? { ...one, enabled: true } : one,
    ),
    context,
  );
  const address = addressSource(presetOf(target.platformId)) === "streamer" && (
    <ServerField
      target={target}
      help={t("platforms.server.withKey")}
      focused={focused}
    />
  );
  if (Guide)
    return (
      <Guide target={target} pasting={pasting} onPaste={() => setPasting(true)}>
        {address}
        <KeyBox target={target} signIn={false} focused={focused} />
      </Guide>
    );
  return (
    <>
      {!byAccount && !(target.hasKey && hasValidUrl(target)) && (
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
  );
}
