"use client";

import {
  LOCALES,
  LOCALE_COOKIE,
  LOCALE_LABEL,
  localePath,
  type Locale,
} from "@/lib/i18n";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";

// Save the preference before navigation so the proxy cannot redirect it back.

const ONE_YEAR = 60 * 60 * 24 * 365;

function remember(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

export function LocaleLink({
  hrefLang,
  ...props
}: Omit<ComponentProps<"a">, "hrefLang" | "onClick"> & { hrefLang: Locale }) {
  return (
    <a {...props} hrefLang={hrefLang} onClick={() => remember(hrefLang)} />
  );
}
export function LocaleSwitch({
  current,
  label,
  full = false,
}: {
  current: Locale;
  label: string;
  full?: boolean;
}) {
  const other = LOCALES.find((l) => l !== current) ?? current;

  return (
    <LocaleLink
      href={localePath(other)}
      hrefLang={other}
      lang={other}
      aria-label={label}
      title={label}
      // A plain join keeps tailwind-merge out of the browser bundle; these classes never conflict.
      className={[
        "inline-flex shrink-0 items-center gap-2 rounded-md font-[650] whitespace-nowrap text-muted",
        "outline-offset-2 transition-colors duration-150 hover:bg-surface-2 hover:text-cream focus-visible:outline-[3px] focus-visible:outline-brass",
        "[&>svg]:h-[15px] [&>svg]:w-[15px] [&>svg]:shrink-0 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:[stroke-linecap:round] [&>svg]:[stroke-linejoin:round] [&>svg]:[stroke-width:1.9]",
        full ? "min-h-11 px-3 text-[0.95rem]" : "min-h-9 px-2 text-[0.84rem]",
        "[@media(pointer:coarse)]:min-h-11",
      ].join(" ")}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <ellipse cx="12" cy="12" rx="4" ry="10" />
        <path d="M2 12h20" />
      </svg>
      {LOCALE_LABEL[other]}
    </LocaleLink>
  );
}

export function SearchLocaleLink(props: ComponentProps<typeof LocaleLink>) {
  const current = useSearchParams();
  const params = new URLSearchParams();
  for (const name of ["q", "section"]) {
    const value = current.get(name);
    if (value) params.set(name, value);
  }
  return (
    <LocaleLink
      {...props}
      href={
        (props.href ?? "").split("?")[0] +
        (params.size ? "?" + params.toString() : "")
      }
    />
  );
}
