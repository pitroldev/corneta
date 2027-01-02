import { Copy } from "lucide-react";
import { useState } from "react";
import { ByHand, PutInObs, PutInScene } from "../../components/PutInObs";
import { Button } from "../../components/ui";
import { api, type OverlayInfo } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { addressOf } from "../../lib/overlayParts";
import { toast } from "../../lib/toast";
import { useEncoder } from "../../lib/useEncoder";
import { errMsg } from "../../lib/utils";
import type { Surface } from "../../overlay/look";
import type { OverlayPages } from "./useOverlayPages";

/** What OBS calls the overlay. The alerts were the first, and keep the name they came with. */
const SOURCES = {
  chat: "chat.overlay.source.chat",
  highlight: "chat.overlay.source.highlight",
  counter: "chat.overlay.source.counter",
} as const;

/** Turns an overlay on and puts it in the scene that is open in OBS, even if another scene has it. */
function usePut(surface: Surface, pages: OverlayPages, added: string) {
  const t = useT();
  const [putting, setPutting] = useState(false);
  const put = async () => {
    setPutting(true);
    try {
      const info = await pages.turn(surface, true);
      // The screen already says why they did not open.
      if (!info) return;
      await api.overlayObsAddSource(
        addressOf(info, surface),
        surface === "alerts" ? undefined : t(SOURCES[surface]),
      );
      pages.sent(surface);
      toast.success(added);
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setPutting(false);
    }
  };
  return { there: pages.inObs(surface), putting, onPut: () => void put() };
}

const addressIn = (info: OverlayInfo | null, surface: Surface) =>
  info && addressOf(info, surface);

/** The one thing to do for an overlay to reach OBS, or the news that it already did. */
export function ObsAction({
  surface,
  pages,
  onSetup,
}: {
  surface: Surface;
  pages: OverlayPages;
  onSetup: () => void;
}) {
  const t = useT();
  const { name: app } = useEncoder();
  const name = t(`chat.overlay.block.${surface}`);
  const put = usePut(surface, pages, t("overlays.obs.added", { name, app }));
  // Nothing gets to OBS without the pages, and the screen offers to open them again.
  if (pages.failed) return null;
  return (
    <PutInObs
      {...put}
      settling={pages.settling || pages.busy}
      address={addressIn(pages.info, surface)}
      // The address only works while the overlay is on.
      onByHand={() => void pages.turn(surface, true)}
      onSetup={onSetup}
    />
  );
}

export function PutOverlayInScene({
  surface,
  pages,
}: {
  surface: Surface;
  pages: OverlayPages;
}) {
  const t = useT();
  const name = t(`chat.overlay.block.${surface}`);
  const put = usePut(surface, pages, t("overlays.obs.scene.added", { name }));
  return <PutInScene {...put} />;
}

/** The same address, for whoever wants to put it somewhere by themselves. */
export function CopyAddress({
  surface,
  info,
}: {
  surface: Surface;
  info: OverlayInfo | null;
}) {
  const t = useT();
  return (
    <ByHand
      address={addressIn(info, surface)}
      trigger={(props) => (
        <Button
          {...props}
          size="sm"
          variant="ghost"
          disabled={!info}
          title={info ? undefined : t("overlays.byHand.off")}
        >
          <Copy className="size-4" aria-hidden />
          {t("overlays.byHand")}
        </Button>
      )}
    />
  );
}
