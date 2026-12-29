"use client";

import { useState, type ReactNode } from "react";
import { barOf, type BarId } from "@/app/_bars/bars";
import { PLATFORM_LOGOS } from "@/app/_components/platform-logos";
import { MICROSOFT_STORE_URL } from "@/lib/download";
import {
  answerFor,
  LEAST,
  readMbps,
  showMbps,
  uploadFor,
  withSound,
  writeMbps,
} from "@/lib/editorial/upload-math";
import type { Locale } from "@/lib/i18n";
import { colorsOf } from "./drawings/parts";

const COPY = {
  "pt-BR": {
    add: "Adicionar",
    remove: "Tirar",
    kicker: "Faça a conta",
    title: "Quanto a sua live vai pedir?",
    hint: "O número é o bitrate do vídeo que cada plataforma recebe. Na dúvida, deixe como está.",
    input: (platform: string) =>
      `Bitrate do vídeo pra ${platform}, em megabits por segundo`,
    total: "Imagem e som, somados",
    least: "Upload mínimo",
    calm: "Upload pra ficar tranquilo",
    range: (low: string, high: string) => `${low} a ${high} Mbps`,
    margin: "folga",
    have: "Quanto de upload você tem?",
    answers: {
      plenty: "Cabe com sobra.",
      fits: "Cabe.",
      tight: "Tá no limite. Qualquer oscilação trava a live.",
      over: "Não cabe. Baixe o bitrate ou tire uma plataforma.",
    },
    note: "O mínimo leva 20% de folga, a régua da Corneta. Pra ficar tranquilo, o YouTube recomenda de 1,5 a 2 vezes a soma quando a live vai pra várias plataformas.",
  },
  en: {
    add: "Add",
    remove: "Remove",
    kicker: "Do the math",
    title: "How much will your stream need?",
    hint: "The number is the bitrate of the video each platform gets. If in doubt, leave it as it is.",
    input: (platform: string) =>
      `Video bitrate for ${platform}, in megabits per second`,
    total: "Picture and sound, added up",
    least: "Minimum upload",
    calm: "Upload for peace of mind",
    range: (low: string, high: string) => `${low} to ${high} Mbps`,
    margin: "margin",
    have: "How much upload do you have?",
    answers: {
      plenty: "It fits, with room to spare.",
      fits: "It fits.",
      tight: "Right at the edge. Any wobble will freeze the stream.",
      over: "It doesn't fit. Lower the bitrate or take a platform out.",
    },
    note: "The minimum carries a 20% margin, Corneta's own rule. For peace of mind, YouTube recommends 1.5 to 2 times the sum when a stream goes to several platforms.",
  },
  es: {
    add: "Agregar",
    remove: "Quitar",
    kicker: "Haz la cuenta",
    title: "¿Cuánto va a pedir tu stream?",
    hint: "El número es el bitrate del video que recibe cada plataforma. Si tienes dudas, déjalo como está.",
    input: (platform: string) =>
      `Bitrate del video para ${platform}, en megabits por segundo`,
    total: "Imagen y sonido, sumados",
    least: "Subida mínima",
    calm: "Subida para estar tranquilo",
    range: (low: string, high: string) => `${low} a ${high} Mbps`,
    margin: "margen",
    have: "¿Cuánta subida tienes?",
    answers: {
      plenty: "Cabe de sobra.",
      fits: "Cabe.",
      tight: "Está al límite. Cualquier variación traba el stream.",
      over: "No cabe. Baja el bitrate o quita una plataforma.",
    },
    note: "El mínimo lleva 20 % de margen, la regla de Corneta. Para estar tranquilo, YouTube recomienda de 1,5 a 2 veces la suma cuando el stream va a varias plataformas.",
  },
} as const;

const PLATFORMS: readonly { id: BarId; name: string; video: number }[] = [
  { id: "twitch", name: "Twitch", video: 6 },
  { id: "youtube", name: "YouTube", video: 6 },
  { id: "kick", name: "Kick", video: 6 },
  { id: "facebook", name: "Facebook", video: 4 },
  { id: "tiktok", name: "TikTok", video: 3 },
  { id: "instagram", name: "Instagram", video: 2.5 },
];
const FIRST: readonly BarId[] = ["twitch", "youtube", "kick"];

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
  const show = (value: number) => showMbps(value, locale);
  const [typed, setTyped] = useState<Partial<Record<BarId, string>>>(() =>
    Object.fromEntries(
      PLATFORMS.filter(({ id }) => FIRST.includes(id)).map(({ id, video }) => [
        id,
        writeMbps(video, locale),
      ]),
    ),
  );
  const [have, setHave] = useState("");
  const chosen = PLATFORMS.filter(({ id }) => id in typed).map((platform) => ({
    ...platform,
    size: withSound(readMbps(typed[platform.id] ?? "")),
  }));
  const total = chosen.reduce((sum, { size }) => sum + size, 0);
  const { least, calm } = uploadFor(total);
  const answer =
    total > 0 && readMbps(have) > 0 ? answerFor(readMbps(have), total) : null;
  const put = (id: BarId, value: string) =>
    setTyped((now) => ({ ...now, [id]: value }));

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
        {chosen.map(({ id, name }) => (
          <div key={id} style={{ ["--c" as string]: barOf(id).color }}>
            <label>
              <span>{name}</span>
              <span>
                <NumberField
                  value={typed[id] ?? ""}
                  label={copy.input(name)}
                  onType={(value) => put(id, value)}
                  onLeave={(value) =>
                    put(id, writeMbps(readMbps(value), locale))
                  }
                />
                <b>Mbps</b>
              </span>
            </label>
            {chosen.length > 1 && (
              <button
                type="button"
                aria-label={`${copy.remove} ${name}`}
                onClick={() =>
                  setTyped((all) =>
                    Object.fromEntries(
                      Object.entries(all).filter(([other]) => other !== id),
                    ),
                  )
                }
              >
                {copy.remove}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="editorial-upload-calculator__more">
        {PLATFORMS.filter(({ id }) => !(id in typed)).map(
          ({ id, name, video }) => (
            <button
              type="button"
              key={id}
              aria-label={`${copy.add} ${name}`}
              onClick={() => put(id, writeMbps(video, locale))}
            >
              + {name}
            </button>
          ),
        )}
      </div>

      <div className="editorial-upload-calculator__bar" aria-hidden="true">
        {chosen
          .filter(({ size }) => size > 0)
          .map(({ id, size }) => (
            <span key={id} style={{ ...colorsOf(id), flexGrow: size }}>
              <svg viewBox="0 0 24 24">
                <path d={PLATFORM_LOGOS[id]} />
              </svg>
            </span>
          ))}
        {total > 0 ? (
          <span className="is-margin" style={{ flexGrow: total * (LEAST - 1) }}>
            {copy.margin}
          </span>
        ) : null}
      </div>

      <div className="editorial-upload-calculator__result" aria-live="polite">
        <div>
          <span>{copy.total}</span>
          <strong>{show(total)} Mbps</strong>
        </div>
        <div>
          <span>{copy.least}</span>
          <strong>{show(least)} Mbps</strong>
        </div>
        <div>
          <span>{copy.calm}</span>
          <strong>{copy.range(show(calm[0]), show(calm[1]))}</strong>
        </div>
      </div>

      <div className="editorial-upload-calculator__have">
        <label>
          <span>{copy.have}</span>
          <span>
            <NumberField value={have} onType={setHave} />
            <b>Mbps</b>
          </span>
        </label>
        <p role="status" data-answer={answer ?? undefined}>
          {answer ? copy.answers[answer] : null}
        </p>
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

function NumberField({
  value,
  label,
  onType,
  onLeave,
}: {
  value: string;
  label?: string;
  onType: (value: string) => void;
  onLeave?: (value: string) => void;
}) {
  return (
    <input
      type="text"
      maxLength={8}
      inputMode="decimal"
      value={value}
      aria-label={label}
      onChange={(event) => {
        const raw = event.currentTarget.value;
        if (/^\d{0,4}([.,]\d{0,3})?$/.test(raw)) onType(raw);
      }}
      onBlur={(event) => onLeave?.(event.currentTarget.value)}
    />
  );
}
