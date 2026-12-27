import type { Locale, T } from "@/lib/i18n";
import { barNames } from "@/lib/live-copy";
import { Lines } from "../_bars/lines";
import { Shelf } from "../_bars/shelf";

/** Which platforms, and whether the visitor's internet can feed them all. */
export function Platforms({ t, locale }: { t: T; locale: Locale }) {
  return (
    <section id="plataformas" className="b-platforms">
      <div className="b-platforms-title">
        <h2 className="b-h2">
          <Lines text={t("shelf.title")} tones={["cream"]} />
        </h2>
        <p>{t("shelf.text")}</p>
      </div>
      <Shelf
        locale={locale}
        copy={{
          names: barNames(t),
          experimental: t("steps.platforms.tag.experimental"),
          menu: t("shelf.menu"),
          unit: t("shelf.unit"),
          upload: t("shelf.upload"),
          total: t("shelf.total"),
          ok: t("shelf.ok"),
          tight: t("shelf.tight"),
          short: t("shelf.short"),
          none: t("shelf.none"),
        }}
      />
      <small className="b-platforms-note">
        <strong>{t("steps.platforms.note.experimental.strong")}</strong>{" "}
        {t("steps.platforms.note.validation")}
      </small>
    </section>
  );
}
