import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { Copy, Download, X } from "lucide-react";
import { Choice } from "../../components/Choice";
import { Modal } from "../../components/Modal";
import { Button, IconButton } from "../../components/ui";
import { api } from "../../lib/api";
import type { DrawnLook } from "../../lib/channelLook";
import { useI18n } from "../../lib/i18n";
import {
  copyPoster,
  POSTER_SHAPES,
  POSTER_SIZE,
  posterToBlob,
  type PosterShape,
} from "../../lib/poster";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";
import { ColorRow } from "../overlays/ColorRow";
import { useDrawing } from "../overlays/useDrawing";

/** An image made to be posted: how it looks, on the left, and what the streamer can change. */
export function PosterModal({
  heading,
  preview,
  file,
  look,
  draw,
  pending = false,
  children,
  onClose,
}: {
  heading: string;
  /** What the image is, for people who cannot see it. */
  preview: string;
  file: string;
  /** What it starts with; the colour picked here is only for this image. */
  look: DrawnLook;
  /** Runs again once the letters load, so it must keep its identity between renders. */
  draw: (
    context: CanvasRenderingContext2D,
    look: DrawnLook,
    shape: PosterShape,
  ) => void;
  /** Something of the image is still on its way. */
  pending?: boolean;
  /** What else can be changed about it. */
  children?: ReactNode;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState<"copy" | "download" | null>(null);
  const [shape, setShape] = useState<PosterShape>("feed");
  const [picked, pick] = useState<string>();
  const [passing, setPassing] = useState<string | null>(null);
  const color = passing ?? picked ?? look.color;
  const { width, height } = POSTER_SIZE[shape];
  const paint = useCallback(
    (context: CanvasRenderingContext2D) =>
      draw(context, { ...look, color }, shape),
    [draw, look, color, shape],
  );
  const complain = useCallback(
    (error: unknown) =>
      toast.error(
        error === null
          ? t("reports.recap.error.canvas")
          : t("reports.recap.error.draw", { err: errMsg(error) }),
      ),
    [t],
  );
  const [canvas, setCanvas] = useDrawing(paint, look.letters, complain);

  const copy = async () => {
    if (!canvas) return;
    setBusy("copy");
    try {
      await copyPoster(canvas);
      toast.success(t("reports.recap.copied"));
    } catch {
      toast.error(t("reports.recap.error.copy"));
    } finally {
      setBusy(null);
    }
  };
  const download = async () => {
    if (!canvas) return;
    setBusy("download");
    try {
      const image = await posterToBlob(canvas);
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
      title={heading}
      onClose={onClose}
      initialFocusRef={headingRef}
      className="max-w-[1000px] overflow-hidden rounded-xl bg-surface pop"
    >
      <div className="flex h-(--dialog-room) max-h-[60rem] flex-col gap-4 p-6 pt-5 [@media(max-height:640px)]:gap-3 [@media(max-height:640px)]:p-4">
        <header className="flex shrink-0 items-center justify-between gap-4">
          <h3 ref={headingRef} tabIndex={-1} className="text-2xl outline-none!">
            {heading}
          </h3>
          <IconButton label={t("reports.recap.modal.close")} onClick={onClose}>
            <X className="size-5" />
          </IconButton>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_19.875rem] gap-7">
          <div className="grid min-h-0 place-items-center rounded-lg bg-night p-6 [@media(max-height:640px)]:p-4">
            <canvas
              ref={setCanvas}
              width={width}
              height={height}
              role="img"
              aria-label={preview}
              className="block h-auto max-h-full min-h-0 w-auto max-w-full"
              style={{ aspectRatio: `${width} / ${height}` }}
            />
          </div>

          <div className="flex min-h-0 flex-col gap-4 [@media(max-height:640px)]:gap-3">
            {/* The outline of what is picked needs room on every side. */}
            <div className="-mx-2 -mt-2 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-2 pt-2 [@media(max-height:640px)]:gap-3.5">
              <Part label={t("overlays.face.color")}>
                <div className="flex flex-wrap gap-[0.5625rem]">
                  <ColorRow
                    value={color}
                    onPreview={setPassing}
                    onChange={pick}
                    size="size-9 [@media(max-height:640px)]:size-8"
                  />
                </div>
              </Part>
              {children}
              <Part
                label={t("reports.recap.shape")}
                note={`${width} × ${height}`}
              >
                <Choice
                  label={t("reports.recap.shape")}
                  value={shape}
                  onChange={setShape}
                  options={POSTER_SHAPES.map((value) => ({
                    value,
                    label: t(`reports.recap.shape.${value}`),
                  }))}
                />
              </Part>
            </div>
            <div className="flex shrink-0 flex-col gap-2.5 pb-1 pr-1">
              <Button
                variant="primary"
                size="lg"
                className="[@media(max-height:640px)]:h-12"
                loading={busy === "copy" || pending}
                disabled={busy !== null}
                onClick={() => void copy()}
              >
                {busy !== "copy" && !pending && (
                  <Copy className="size-5" aria-hidden />
                )}
                {t("reports.recap.copy")}
              </Button>
              <Button
                className="h-12 [@media(max-height:640px)]:h-10"
                loading={busy === "download"}
                disabled={busy !== null || pending}
                onClick={() => void download()}
              >
                {busy !== "download" && (
                  <Download className="size-4" aria-hidden />
                )}
                {t("reports.recap.download")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** How tall what can be chosen is. A low window has to fit it all too. */
export const PILL = "h-9 [@media(max-height:640px)]:h-8";

/** Things to change under what they change. */
export function Part({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <div className="mb-2 flex items-baseline justify-between text-sm font-semibold text-ink-muted">
        <span id={id}>{label}</span>
        {note && (
          <span className="text-xs font-normal tabular-nums text-ink-faint">
            {note}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
