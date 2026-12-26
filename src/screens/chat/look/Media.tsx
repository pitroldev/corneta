/** Choosing among the pictures the streamer already brought, or bringing another. */
import { ImagePlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../../../components/ui";
import { api, IS_TAURI } from "../../../lib/api";
import { IS_WINDOWS } from "../../../lib/api/runtime";
import { useT } from "../../../lib/i18n";
import { toast } from "../../../lib/toast";
import { cn, errMsg } from "../../../lib/utils";
import {
  isSeeThrough,
  mediaKind,
  mediaType,
  type OwnFile,
} from "../../../overlay/media";
import { keepFile } from "../../../overlay/rules";
import { Field } from "./controls";
import { useStudio } from "./studio";

export function MediaField({
  label,
  note,
  value,
  images = false,
  onReset,
  onPut,
}: {
  label: string;
  note?: string;
  value: string | undefined;
  /** Only pictures, where a video could not play. */
  images?: boolean;
  onReset?: () => void;
  /** `media` is the list of files once this one is in it. */
  onPut: (file: string | undefined, media: OwnFile[]) => void | Promise<void>;
}) {
  const t = useT();
  const { settings } = useStudio();
  const [asking, setAsking] = useState(false);
  const looksBlack = useLooksBlack(value);
  const fits = (file: string) => {
    const kind = mediaKind(file);
    return kind === "image" || (kind === "video" && !images);
  };
  const files = settings.overlayMedia.filter(({ file }) => fits(file));
  const put = (file?: string) => void onPut(file, settings.overlayMedia);
  const pick = async () => {
    setAsking(true);
    try {
      const own = await api.overlayMediaPick(false);
      if (!own) return;
      if (fits(own.file)) await onPut(own.file, keepFile(settings, own));
      else toast.error(t("look.media.images"));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAsking(false);
    }
  };
  return (
    <Field label={label} onReset={onReset}>
      {note && <p className="text-xs text-ink-muted">{note}</p>}
      {files.length > 0 && (
        <ul className="grid grid-cols-5 gap-1.5">
          {files.map(({ file, name }) => (
            <li key={file}>
              <button
                type="button"
                aria-pressed={file === value}
                aria-label={name}
                title={name}
                onClick={() => put(file === value ? undefined : file)}
                className={cn(
                  "grid aspect-square w-full place-items-center overflow-hidden rounded-md border-2 bg-surface-2",
                  file === value
                    ? "border-brass"
                    : "border-transparent hover:border-brass/60",
                )}
              >
                <Miniature file={file} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {looksBlack && (
        <p className="text-xs text-ink-muted">{t("look.media.black")}</p>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1"
          loading={asking}
          onClick={() => void pick()}
        >
          {!asking && <ImagePlus className="size-4" aria-hidden />}
          {t("look.media.pick")}
        </Button>
        {value && (
          <Button size="sm" onClick={() => put()}>
            <X className="size-4" aria-hidden />
            {t("look.media.remove")}
          </Button>
        )}
      </div>
    </Field>
  );
}

/** WebKit, on macOS and Linux, paints black behind a video with transparency. OBS does not. */
function useLooksBlack(file: string | undefined): boolean {
  const [seeThrough, setSeeThrough] = useState<string>();
  useEffect(() => {
    if (!file || !IS_TAURI || IS_WINDOWS || mediaType(file) !== "video/webm")
      return;
    let open = true;
    void api
      .overlayMedia(file)
      .then((blob) => blob && isSeeThrough(blob))
      .then((yes) => {
        if (open && yes) setSeeThrough(file);
      })
      .catch(() => {});
    return () => {
      open = false;
    };
  }, [file]);
  return !!file && seeThrough === file;
}

function Miniature({ file }: { file: string }) {
  const [address, setAddress] = useState<string>();
  const video = mediaKind(file) === "video";
  useEffect(() => {
    let open = true;
    let made: string | undefined;
    void api
      .overlayMedia(file)
      .then(async (blob) => {
        if (!blob || !open) return;
        // The window's policy takes videos from a blob, but pictures only inline.
        const url = video
          ? (made = URL.createObjectURL(blob))
          : await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
        if (open) setAddress(url);
      })
      .catch(() => {});
    return () => {
      open = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file, video]);
  if (!address) return null;
  return video ? (
    <video src={address} muted className="size-full object-cover" />
  ) : (
    <img src={address} alt="" className="size-full object-cover" />
  );
}
