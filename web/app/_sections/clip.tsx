import type { Locale, T } from "@/lib/i18n";
import { ClipDesk } from "../_bars/clip-desk";
import { Lines } from "../_bars/lines";
import { RecapDemo } from "../_bars/recap-demo";

/** Landscape and vertical at once, and the moments of both already marked. */
export function Upright({ t }: { t: T }) {
  return (
    <section className="b-night b-upright">
      <div className="b-upright-title">
        <h2 className="b-h2">
          <Lines text={t("upright.title")} tones={["ink", "night"]} />
        </h2>
        <p>{t("upright.text")}</p>
      </div>
      <ClipDesk
        copy={{
          drag: t("upright.drag"),
          chat: t("clip.chat"),
          you: t("clip.you"),
          live: t("clip.live"),
          frame: t("clip.frame"),
          camera: t("clip.camera"),
          download: t("clip.download"),
          saving: t("clip.saving"),
          messages: t("clip.messages"),
          marks: t("clip.marks"),
        }}
      >
        <h2 className="b-h2">
          <Lines text={t("clip.title")} tones={["ink", "night"]} />
        </h2>
        <small>{t("clip.note")}</small>
      </ClipDesk>
    </section>
  );
}

/** Every stream of the month added up, in a picture that is ready to post. */
export function Recap({
  t,
  locale,
  soon,
}: {
  t: T;
  locale: Locale;
  soon: boolean;
}) {
  return (
    <section className="b-night b-recap">
      <RecapDemo
        copy={{
          posters: {
            month: `/images/lp/${locale}/recap.webp`,
            year: `/images/lp/${locale}/recap-year.webp`,
          },
          alts: { month: t("recap.month.alt"), year: t("recap.year.alt") },
          pick: { month: t("recap.month"), year: t("recap.year") },
          menu: t("recap.menu"),
        }}
      >
        <h2 className="b-h2">
          <Lines text={t("recap.title")} tones={["ink", "night"]} />
        </h2>
        <p>
          {t("recap.text")}
          {soon && (
            <small>
              <b>{t("soon.part")}</b>
            </small>
          )}
        </p>
      </RecapDemo>
    </section>
  );
}
