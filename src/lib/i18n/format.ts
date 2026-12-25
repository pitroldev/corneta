import { formatTag, type Locale } from "./locale";

export interface Fmt {
  date: (ms: number) => string;
  time: (ms: number) => string;
  /** Day and month in words, for a sentence. */
  day: (ms: number) => string;
  /** Month name; 0 is January. */
  month: (month: number, style?: "long" | "short" | "narrow") => string;
  num: (v: number) => string;
  dec: (v: number, digits?: number) => string;
  bitrate: (kbps: number) => string;
  dur: (seconds: number) => string;
  compare: (a: string, b: string) => number;
}

/** Use locale-independent ISO dates in filenames for stable sorting. */
export function fileStamp(ms: number): string {
  const d = new Date(ms);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function makeFmt(locale: Locale): Fmt {
  const tag = formatTag(locale);
  const collator = new Intl.Collator(tag);
  const dateFmt = new Intl.DateTimeFormat(tag, {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
  const timeFmt = new Intl.DateTimeFormat(tag, {
    hour: "2-digit",
    minute: "2-digit",
    // Use a 24-hour clock to keep report time columns aligned.
    hour12: false,
  });

  const dayFmt = new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "long",
  });

  const numFmt = new Intl.NumberFormat(tag);
  const decimals = new Map<number, Intl.NumberFormat>();
  const dec = (v: number, digits = 1) => {
    let formatter = decimals.get(digits);
    if (!formatter) {
      formatter = new Intl.NumberFormat(tag, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
      decimals.set(digits, formatter);
    }
    return formatter.format(v);
  };

  return {
    date: (ms) => dateFmt.format(ms),
    time: (ms) => timeFmt.format(ms),
    day: (ms) => dayFmt.format(ms),
    month: (month, style = "long") =>
      new Date(2026, month, 1).toLocaleDateString(tag, { month: style }),
    num: (v) => numFmt.format(v),
    dec,
    bitrate: (kbps) =>
      kbps >= 1000 ? `${dec(kbps / 1000)} Mbps` : `${Math.round(kbps)} kbps`,
    dur: (seconds) => {
      const total = Math.round(seconds / 60);
      const h = Math.floor(total / 60);
      const m = total % 60;
      // Portuguese and Spanish omit the minute suffix after hours; English includes it.
      const mm = String(m).padStart(2, "0");
      if (locale === "en") return h > 0 ? `${h}h${mm}m` : `${m}m`;
      return h > 0 ? `${h}h${mm}` : `${m}min`;
    },
    compare: (a, b) => collator.compare(a, b),
  };
}
