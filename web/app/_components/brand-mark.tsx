import { Mascot } from "./decor";

/** The tile of `app/icon.svg` with the name beside it. */
export function BrandMark({
  onInk = false,
  tight = false,
}: {
  onInk?: boolean;
  /** Drops the name on very narrow screens. */
  tight?: boolean;
}) {
  return (
    <span className="flex items-center gap-3">
      <span
        className={`grid size-[35px] shrink-0 -rotate-6 place-items-center rounded-md bg-brass text-ink [&>svg]:size-[27px] ${onInk ? "" : "outline-2 -outline-offset-2 outline-ink [box-shadow:3px_4px_0_var(--ink)]"}`}
      >
        <Mascot />
      </span>
      <span
        className={`pt-[0.12em] font-display text-[1.62rem] leading-none font-extrabold tracking-[-0.02em] ${tight ? "max-[400px]:hidden" : ""}`}
      >
        Corneta
      </span>
    </span>
  );
}
