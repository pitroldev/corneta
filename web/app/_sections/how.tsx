import type { Locale, MessageKey, T } from "@/lib/i18n";
import { stepsFor } from "@/lib/content";
import { howCopy } from "@/lib/live-copy";
import { clock, lpMedia } from "@/lib/lp-media";
import { HowDemo } from "../_bars/how-demo";
import { Lines } from "../_bars/lines";
import { Slots } from "../_bars/slots";
import { HeroVideo } from "../_components/hero-video";
import { PlayIcon } from "../_components/icons";

const FACTS = [1, 2, 3] as const;

/** One press in the app's own window, and every platform goes on air. */
export function How({ t, locale }: { t: T; locale: Locale }) {
  return (
    <section id="como-funciona" className="b-how">
      <h2 className="b-h2">
        <Lines text={t("how.title")} tones={["cream", "night"]} />
      </h2>
      <HowDemo copy={howCopy(t)} locale={locale} />
      <ol role="list" className="b-facts">
        {FACTS.map((n) => (
          <li key={n}>
            <h3>{t(`how.${n}.title` as MessageKey)}</h3>
            <p>{t(`how.${n}.text` as MessageKey)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const CHAPTERS = ["obs", "platforms", "golive", "chat"] as const;

/** The video of the real app, on a test card. */
export function Film({
  t,
  locale,
  soon,
}: {
  t: T;
  locale: Locale;
  soon: boolean;
}) {
  const media = lpMedia(locale);
  return (
    <section className="b-film">
      <div className="b-wall" data-dock="film" data-face="flat">
        <Slots />
      </div>
      <h2 className="b-h2">
        <Lines text={t("film.title")} tones={["ink"]} />
      </h2>
      <HeroVideo
        webm={media.video.webm}
        mp4={media.video.mp4}
        poster={media.poster}
        captions={{
          src: media.video.captions,
          lang: locale,
          label: t("hero.video.captions"),
        }}
        copy={{
          play: t("hero.video.play"),
          retry: t("hero.video.retry"),
          blocked: t("hero.video.blocked"),
          failed: t("hero.video.failed"),
          duration: clock(media.video.seconds),
          videoLabel: t("hero.video.label"),
          waiting: t("hero.video.wait"),
        }}
      />
      {soon && <small>{t("soon.page")}</small>}
      <ol role="list" className="b-steps" aria-label={t("film.text")}>
        {stepsFor(t).map((step, index) => {
          const at = media.chapters[CHAPTERS[index]];
          return (
            <li key={step.title}>
              <a href="#video" data-video-seek={at}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                <em>
                  <PlayIcon />
                  {t("how.watch").replace("{time}", clock(at))}
                </em>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
