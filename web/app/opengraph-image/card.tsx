import { ImageResponse } from "next/og";
import { translator, type Locale } from "@/lib/i18n";
import { SOCIAL_IMAGE_SIZE } from "@/lib/social-image";
import { BRASS, INK } from "../_bars/bars";
import { cardFonts } from "./fonts";
import { BrandMark, CardBars, CardFrame, Words } from "./parts";

const TITLE: Record<Locale, readonly string[]> = {
  "pt-BR": ["Sua live em todas", "as plataformas."],
  en: ["Your stream on", "every platform."],
  es: ["Tu stream en todas", "las plataformas."],
};

export async function socialCard(locale: Locale) {
  return new ImageResponse(
    <CardFrame>
      <CardBars heights={[84, 118, 156, 214, 296, 404, 554]} logo={42} />
      <BrandMark />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          marginTop: 34,
        }}
      >
        {TITLE[locale].map((text) => (
          <Words key={text} text={text} size={88} />
        ))}
        <div
          style={{
            display: "flex",
            marginTop: 10,
            padding: "2px 18px 12px 12px",
            color: BRASS,
            background: INK,
          }}
        >
          <Words text={translator(locale)("hero.title.free")} size={88} />
        </div>
      </div>
    </CardFrame>,
    { ...SOCIAL_IMAGE_SIZE, fonts: await cardFonts() },
  );
}
