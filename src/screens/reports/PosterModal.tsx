import { useEffect, useRef, useState } from "react";
import { Copy, Download, X } from "lucide-react";
import { Modal } from "../../components/Modal";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import {
  copyRecap,
  recapToBlob,
  RECAP_HEIGHT,
  RECAP_WIDTH,
} from "../../lib/recap";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";

/** Preview of an image made to be posted, with copy and save. */
export function PosterModal({
  name,
  heading,
  description,
  preview,
  file,
  draw,
  onClose,
}: {
  name: string;
  heading: string;
  description: string;
  /** What the image is, for people who cannot see it. */
  preview: string;
  file: string;
  /** Runs again once the fonts load, so it must keep its identity between renders. */
  draw: (context: CanvasRenderingContext2D) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState<"copy" | "download" | null>(null);

  useEffect(() => {
    let alive = true;
    let frame = 0;
    const paint = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        frame = requestAnimationFrame(paint);
        return;
      }
      // Some graphics drivers never hand back what the GPU drew, and the image is copied and saved.
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        toast.error(t("reports.recap.error.canvas"));
        return;
      }
      try {
        draw(context);
        void (document.fonts?.ready ?? Promise.resolve()).then(() => {
          if (alive) draw(context);
        });
      } catch (error) {
        toast.error(t("reports.recap.error.draw", { err: errMsg(error) }));
      }
    };
    paint();
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [draw, t]);

  const copy = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy("copy");
    try {
      await copyRecap(canvas);
      toast.success(t("reports.recap.copied"));
    } catch {
      toast.error(t("reports.recap.error.copy"));
    } finally {
      setBusy(null);
    }
  };
  const download = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy("download");
    try {
      const image = await recapToBlob(canvas);
      const saved = await api.saveTextFile({
        name: file,
        label: t("reports.recap.png"),
        ext: "png",
        content: new Uint8Array(await image.arrayBuffer()),
      });
      if (saved) toast.success(t("reports.recap.saved"));
    } catch (error) {
      toast.error(t("reports.recap.error.download", { err: errMsg(error) }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      title={name}
      onClose={onClose}
      initialFocusRef={headingRef}
      className="max-h-[calc(100vh-2rem)] max-w-7xl overflow-hidden rounded-xl bg-surface pop"
    >
      <div className="flex h-[calc(100vh-2rem)] max-h-[60rem] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border-soft px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h3 ref={headingRef} tabIndex={-1} className="text-xl sm:text-2xl">
              {heading}
            </h3>
            <p className="mt-1 max-w-2xl text-xs text-ink-muted sm:text-sm">
              {description}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="size-9 shrink-0 px-0"
            onClick={onClose}
            aria-label={t("reports.recap.modal.close")}
            title={t("reports.recap.modal.close")}
          >
            <X className="size-4" />
          </Button>
        </header>

        <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-1">
          <div className="flex min-h-0 items-center justify-center overflow-auto bg-night p-3 sm:p-5">
            <canvas
              ref={canvasRef}
              width={RECAP_WIDTH}
              height={RECAP_HEIGHT}
              role="img"
              aria-label={preview}
              className="block h-auto max-h-full w-auto max-w-full shrink-0 border-2 border-border-soft object-contain"
              style={{ aspectRatio: `${RECAP_WIDTH} / ${RECAP_HEIGHT}` }}
            />
          </div>

          <aside className="flex min-h-0 flex-col border-t border-border-soft bg-surface px-4 py-3 sm:px-5 sm:py-4 lg:border-t-0 lg:border-l">
            <div className="hidden lg:block">
              <p className="font-display text-lg font-bold">
                {t("reports.recap.modal.ready")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                {t("reports.recap.modal.hint")}
              </p>
            </div>
            <p className="mb-3 text-[11px] font-bold uppercase tracking-wide text-ink-faint lg:mt-auto">
              {t("reports.recap.modal.format", {
                width: RECAP_WIDTH,
                height: RECAP_HEIGHT,
              })}
            </p>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              <Button
                variant="primary"
                loading={busy === "copy"}
                disabled={busy !== null}
                onClick={() => void copy()}
              >
                {busy !== "copy" ? <Copy className="size-4" /> : null}
                {t("reports.recap.copy")}
              </Button>
              <Button
                variant="subtle"
                loading={busy === "download"}
                disabled={busy !== null}
                onClick={() => void download()}
              >
                {busy !== "download" ? <Download className="size-4" /> : null}
                {t("reports.recap.download")}
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </Modal>
  );
}
