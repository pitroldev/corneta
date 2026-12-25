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
  header = false,
}: {
  current: Locale;
  label: string;
  /** Beside the navigation there is only room for the language codes on narrower desktops. */
  header?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      // A plain join keeps tailwind-merge out of the browser bundle; these classes never conflict.
      className={[
        "flex w-fit shrink-0 items-start text-[0.84rem] font-[650] whitespace-nowrap text-muted",
        "[&>svg]:mr-1 [&>svg]:h-9 [&>svg]:w-[15px] [&>svg]:shrink-0 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:[stroke-linecap:round] [&>svg]:[stroke-linejoin:round] [&>svg]:[stroke-width:1.9]",
        "[&_a]:inline-flex [&_a]:min-h-9 [&_a]:items-center [&_a]:rounded-md [&_a]:px-2 [&_a]:outline-offset-2 [&_a]:transition-colors [&_a]:duration-150 [&_a]:hover:bg-surface-2 [&_a]:hover:text-cream [&_a]:focus-visible:outline-[3px] [&_a]:focus-visible:outline-brass",
        "[@media(pointer:coarse)]:[&_a]:min-h-11 [@media(pointer:coarse)]:[&>svg]:h-11",
      ].join(" ")}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <ellipse cx="12" cy="12" rx="4" ry="10" />
        <path d="M2 12h20" />
      </svg>
      <span className="flex flex-wrap">
        {LOCALES.filter((locale) => locale !== current).map((locale) => (
          <LocaleLink
            key={locale}
            href={localePath(locale)}
            hrefLang={locale}
            lang={locale}
          >
            <span
              className={
                header ? "min-[1024px]:max-[1180px]:sr-only" : undefined
              }
            >
              {LOCALE_LABEL[locale]}
            </span>
            {header && (
              <span
                aria-hidden="true"
                className="hidden min-[1024px]:max-[1180px]:inline"
              >
                {locale.slice(0, 2).toUpperCase()}
              </span>
            )}
          </LocaleLink>
        ))}
      </span>
    </div>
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
