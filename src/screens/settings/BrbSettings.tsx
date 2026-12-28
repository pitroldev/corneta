import { ImageIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Popup } from "../../components/Popup";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { brbSlateGeneration, renderBrbSlate } from "../../lib/brbSlate";
import { isDressed, pauseLook } from "../../lib/channelLook";
import { useI18n, useT } from "../../lib/i18n";
import { openYourLook } from "../../lib/lookDraft";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { PausePicture } from "../overlays/PausePicture";

/** The button that shows the pause screen in use and swaps it for a file or for the default one. */
export function BrbScreen() {
  const t = useT();
  return (
    <Popup
      label={t("settings.brb.slate.label")}
      className="w-80"
      trigger={(props) => (
        <Button
          id="protection-brb-screen"
          size="sm"
          variant="ghost"
          className="-mr-2"
          {...props}
        >
          <ImageIcon className="size-4" aria-hidden />
          {t("settings.brb.slate.change")}
        </Button>
      )}
    >
      <BrbScreenChooser />
    </Popup>
  );
}

function BrbScreenChooser() {
  const { t, locale } = useI18n();
  const kind = useStore((s) => s.config!.settings.brbSlateKind) ?? "auto";
  const fileName = useStore((s) => s.config!.settings.brbSlateFileName);
  const dressed = useStore((s) =>
    isDressed(s.config!.settings.channelLook, "pause"),
  );
  const look = useStore(
    useShallow((s) => pauseLook(s.config!.settings, s.chatLogin) ?? null),
  );
  const setSettings = useStore((s) => s.setSettings);
  const [busy, setBusy] = useState<"pick" | "default" | null>(null);
  const [preview, setPreview] = useState<string>("");

  // Backend previews are base64 JPEGs; an empty string means unavailable.
  const loadPreview = useCallback(async () => {
    try {
      setPreview(await api.getBrbSlatePreview());
    } catch {
      setPreview("");
    }
  }, []);
  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const pick = async () => {
    setBusy("pick");
    try {
      const r = await api.setBrbSlate();
      if (r) {
        setSettings({ brbSlateKind: r.kind, brbSlateFileName: r.fileName });
        toast.success(t("settings.brb.slate.toast.updated"));
        await loadPreview();
      }
    } catch (e) {
      toast.error(
        t("settings.brb.slate.toast.fileError", { error: String(e) }),
      );
    } finally {
      setBusy(null);
    }
  };

  const putDefault = async () => {
    setBusy("default");
    try {
      await api.clearBrbSlate();
      const slate = await renderBrbSlate(t, look);
      if (slate)
        await api.saveBrbSlate(slate, brbSlateGeneration(locale, look));
      setSettings({ brbSlateKind: "auto", brbSlateFileName: undefined });
      toast.success(
        t(
          dressed
            ? "settings.brb.slate.toast.look"
            : "settings.brb.slate.toast.default",
        ),
      );
      await loadPreview();
    } catch (e) {
      toast.error(
        t("settings.brb.slate.toast.defaultError", { error: String(e) }),
      );
    } finally {
      setBusy(null);
    }
  };

  // Media kinds are persisted Rust enum values, not display labels.
  const current =
    kind === "image"
      ? t("settings.brb.slate.using.image", {
          file: fileName ?? t("settings.brb.slate.using.image.fallback"),
        })
      : kind === "video"
        ? t("settings.brb.slate.using.video", {
            file: fileName ?? t("settings.brb.slate.using.video.fallback"),
          })
        : t(
            dressed
              ? "settings.brb.slate.using.look"
              : "settings.brb.slate.using.default",
          );

  return (
    <>
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-sm bg-surface-3">
        {preview ? (
          <img
            src={`data:image/jpeg;base64,${preview}`}
            alt={t("settings.brb.slate.preview.alt")}
            className="size-full bg-black object-contain"
          />
        ) : kind === "auto" ? (
          <PausePicture look={look} />
        ) : (
          <ImageIcon className="size-8 text-ink-faint" aria-hidden />
        )}
      </div>
      <p className="mt-3 break-words font-semibold">{current}</p>
      <p className="mt-1 text-[13px] leading-snug text-ink-muted">
        {t("protections.brb.about")}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <Button
          variant="primary"
          loading={busy === "pick"}
          disabled={busy !== null}
          onClick={() => void pick()}
        >
          {t("settings.brb.slate.custom")}
        </Button>
        {kind !== "auto" && (
          <Button
            variant="ghost"
            loading={busy === "default"}
            disabled={busy !== null}
            onClick={() => void putDefault()}
          >
            {t(
              dressed
                ? "settings.brb.slate.default.look"
                : "settings.brb.slate.default",
            )}
          </Button>
        )}
        {kind === "auto" && (
          <Button variant="ghost" onClick={openYourLook}>
            {t("settings.brb.slate.look")}
          </Button>
        )}
      </div>
    </>
  );
}
