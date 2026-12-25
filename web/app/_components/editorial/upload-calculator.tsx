"use client";

import { useState, type ReactNode } from "react";
import { MICROSOFT_STORE_URL } from "@/lib/download";
import type { Locale } from "@/lib/i18n";

const COPY = {
  "pt-BR": {
    extra: "Adicionar destino",
    vertical: "Saída vertical",
    remove: "Remover",
    kicker: "Faça a conta",
    title: "Quanto a sua live vai pedir?",
    hint: "Use o bitrate de vídeo + áudio de cada saída local.",
    input: (platform: string) =>
      `Bitrate da ${platform} em megabits por segundo`,
    total: "Bitrate somado",
    upload: "Upload estável recomendado",
    range: (low: string, high: string) => `${low} a ${high} Mb/s`,
    note: "Essa faixa usa a margem de 1,5× a 2× indicada pelo YouTube para multistream. Teste com áudio, câmera e movimento reais antes da live.",
  },
  en: {
    extra: "Add destination",
    vertical: "Vertical output",
    remove: "Remove",
    kicker: "Do the math",
    title: "How much will your stream need?",
    hint: "Use the video + audio bitrate of each local output.",
    input: (platform: string) => `${platform} bitrate in megabits per second`,
    total: "Combined bitrate",
    upload: "Recommended stable upload",
    range: (low: string, high: string) => `${low} to ${high} Mb/s`,
    note: "This range uses the 1.5× to 2× margin YouTube recommends for multistreaming. Test with real audio, camera and motion before going live.",
  },
  es: {
    extra: "Agregar destino",
    vertical: "Salida vertical",
    remove: "Quitar",
    kicker: "Haz la cuenta",
    title: "¿Cuánto va a pedir tu stream?",
    hint: "Usa el bitrate de video + audio de cada salida local.",
    input: (platform: string) =>
      `Bitrate de ${platform} en megabits por segundo`,
    total: "Bitrate sumado",
    upload: "Subida estable recomendada",
    range: (low: string, high: string) => `${low} a ${high} Mb/s`,
    note: "Este rango usa el margen de 1,5× a 2× que YouTube recomienda para el multistream. Prueba con audio, cámara y movimiento reales antes del stream.",
  },
} as const;

const DESTINATIONS = [
  { id: "twitch", label: "Twitch", initial: 6 },
  { id: "youtube", label: "YouTube", initial: 4 },
  { id: "kick", label: "Kick", initial: 0 },
] as const;

function safeBitrate(value: string) {
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 0;
}

function formatMbps(locale: Locale, value: number) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  }).format(value);
}

export function UploadCalculator({
  locale,
  storeLabel,
  installShare,
}: {
  locale: Locale;
  storeLabel: string;
  installShare: ReactNode;
}) {
  const copy = COPY[locale];
  const extras = [
    { id: "facebook", label: "Facebook" },
    { id: "tiktok", label: "TikTok" },
    { id: "vertical", label: copy.vertical },
  ];
  const [bitrates, setBitrates] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      DESTINATIONS.map((destination) => [
        destination.id,
        String(destination.initial),
      ]),
    ),
  );
  const destinations = [
    ...DESTINATIONS,
    ...extras.filter((d) => d.id in bitrates),
  ];
  const total = destinations.reduce(
    (sum, destination) => sum + safeBitrate(bitrates[destination.id] ?? ""),
    0,
  );

  return (
    <section
      className="editorial-upload-calculator"
      aria-labelledby="upload-calculator-title"
    >
      <div className="editorial-upload-calculator__heading">
        <p>{copy.kicker}</p>
        <h2 id="upload-calculator-title">{copy.title}</h2>
        <span>{copy.hint}</span>
      </div>

      <div className="editorial-upload-calculator__fields">
        {destinations.map((destination) => (
          <div key={destination.id}>
            <label data-platform={destination.id}>
              <span>{destination.label}</span>
              <span>
                <input
                  type="text"
                  maxLength={8}
                  inputMode="decimal"
                  value={bitrates[destination.id]}
                  onChange={(event) => {
                    const raw = event.currentTarget.value;
                    if (/^\d{0,4}([.,]\d{0,3})?$/.test(raw))
                      setBitrates((current) => ({
                        ...current,
                        [destination.id]: raw,
                      }));
                  }}
                  onBlur={(event) => {
                    const value = formatMbps(
                      locale,
                      safeBitrate(event.currentTarget.value),
                    );
                    setBitrates((current) => ({
                      ...current,
                      [destination.id]: value,
                    }));
                  }}
                  aria-label={copy.input(destination.label)}
                />
                <b>Mb/s</b>
              </span>
            </label>
            {extras.some((d) => d.id === destination.id) && (
              <button
                type="button"
                className="mt-1 text-sm font-bold underline"
                aria-label={copy.remove + " " + destination.label}
                onClick={() =>
                  setBitrates((current) => {
                    const next = { ...current };
                    delete next[destination.id];
                    return next;
                  })
                }
              >
                {copy.remove}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {extras
          .filter((d) => !(d.id in bitrates))
          .map((d) => (
            <button
              type="button"
              key={d.id}
              className="min-h-11 rounded-md border-2 border-current px-3 text-sm font-bold"
              aria-label={copy.extra + " " + d.label}
              onClick={() =>
                setBitrates((current) => ({ ...current, [d.id]: "" }))
              }
            >
              + {d.label}
            </button>
          ))}
      </div>
      <div className="editorial-upload-calculator__result" aria-live="polite">
        <div>
          <span>{copy.total}</span>
          <strong>{formatMbps(locale, total)} Mb/s</strong>
        </div>
        <div>
          <span>{copy.upload}</span>
          <strong>
            {copy.range(
              formatMbps(locale, total * 1.5),
              formatMbps(locale, total * 2),
            )}
          </strong>
        </div>
      </div>

      <p className="editorial-upload-calculator__note">{copy.note}</p>
      <a
        className="editorial-upload-calculator__store-link"
        href={MICROSOFT_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-telemetry-cta="content_download"
      >
        {storeLabel}
      </a>
      {installShare}
    </section>
  );
}
