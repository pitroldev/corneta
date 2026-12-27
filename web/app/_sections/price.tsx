import { Lines } from "../_bars/lines";
import { Receipt } from "../_bars/receipt";
import { Slots, spelling } from "../_bars/slots";
import type { T } from "@/lib/i18n";
import { receiptCopy } from "@/lib/live-copy";

/** What it costs, item by item. */
export function Price({ t, soon }: { t: T; soon: boolean }) {
  const { wall, each } = spelling(t("price.word"));
  return (
    <section id="seu-pc" className="b-night b-price">
      <div
        className="b-wall b-word b-price-wall"
        style={wall}
        data-dock="price"
        data-face="word"
        data-tone="ink"
      >
        <Slots each={each} />
      </div>
      <Receipt copy={receiptCopy(t, soon)}>
        <h2 className="b-h2">
          <span className="sr-only">{t("price.name")} </span>
          <Lines text={t("price.title")} tones={["ink", "night"]} />
        </h2>
        <p>{t("steps.local.body")}</p>
        <a
          className="b-link"
          href="https://github.com/pitroldev/corneta"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("steps.local.proof.link")}
        </a>
      </Receipt>
    </section>
  );
}
