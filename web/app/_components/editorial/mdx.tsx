import type { ReactNode } from "react";
import { EditorialCallout } from "./article";
import {
  Beside,
  Facts,
  Faq,
  Fixes,
  Pins,
  Steps,
  Table,
  Where,
  Words,
} from "./article-blocks";
import "./article-blocks.css";
import { Drawing } from "./drawings";
import { EditorialImage } from "./editorial-image";
import { UploadCalculator } from "./upload-calculator";
import { DesktopInstallShare } from "../desktop-install-share";
import type { EditorialImage as EditorialImageData } from "@/lib/editorial/types";
import { translator, type Locale } from "@/lib/i18n";

export interface EditorialMdxImagePresentation {
  /** Left out for a current screen of Corneta: the article's header already says the version. */
  source?: string;
  version?: string;
  zoomLabel: string;
  zoomCloseLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  zoomFitLabel: string;
  zoomPreviousLabel: string;
  zoomNextLabel: string;
}

// Images must come from validated frontmatter, not arbitrary MDX sources or dimensions.
export function createEditorialMdxComponents({
  locale,
  images,
  imagePresentation,
}: {
  locale: Locale;
  images: readonly EditorialImageData[];
  imagePresentation: (
    image: EditorialImageData,
  ) => EditorialMdxImagePresentation;
}) {
  const imagesByBaseName = new Map(
    images.map((image) => [image.baseName, image] as const),
  );

  function ContentImage({ baseName }: { baseName?: string }) {
    const image = baseName ? imagesByBaseName.get(baseName) : undefined;
    if (!image) {
      throw new Error(
        `ContentImage references an asset not declared in frontmatter: ${baseName ?? "missing"}`,
      );
    }
    const presentation = imagePresentation(image);

    return (
      <EditorialImage
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        marks={image.marks}
        caption={image.caption}
        source={presentation.source}
        version={presentation.version}
        zoomLabel={presentation.zoomLabel}
        zoomCloseLabel={presentation.zoomCloseLabel}
        zoomInLabel={presentation.zoomInLabel}
        zoomOutLabel={presentation.zoomOutLabel}
        zoomFitLabel={presentation.zoomFitLabel}
        zoomPreviousLabel={presentation.zoomPreviousLabel}
        zoomNextLabel={presentation.zoomNextLabel}
      />
    );
  }

  return {
    Beside,
    Callout: EditorialCallout,
    ContentImage,
    Drawing: ({ name }: { name?: string }) => (
      <Drawing locale={locale} name={name} />
    ),
    Facts,
    Faq,
    Fixes,
    Pins,
    Steps,
    table: Table,
    Where: (props: { path?: string; app?: string }) => (
      <Where locale={locale} {...props} />
    ),
    Words: (props: { names?: string; bare?: boolean; children: ReactNode }) => (
      <Words locale={locale} {...props} />
    ),
    UploadCalculator: () => (
      <UploadCalculator
        locale={locale}
        storeLabel={translator(locale)("hero.download.store")}
        installShare={
          <DesktopInstallShare
            locale={locale}
            className="editorial-upload-calculator__share items-start"
          />
        }
      />
    ),
  };
}
