import type { CSSProperties } from "react";
import { BARS, type Bar, type BarId } from "./bars";
import { spell } from "./letters";
import { Logo } from "./logo";

export const barStyle = ({ color, mark }: Bar, order: number) =>
  ({ "--i": order, "--c": color, "--m": mark }) as CSSProperties;

type SlotProps = {
  style?: CSSProperties;
  [mark: `data-${string}`]: string | undefined;
};

/** Places for the bars inside a `data-dock`; without JavaScript they are the bars. */
export function Slots({
  names,
  each,
}: {
  /** Names to show while the real bars are not running. */
  names?: Record<BarId, string>;
  each?: (bar: Bar, order: number) => SlotProps;
}) {
  return BARS.map((bar, i) => {
    const { style, ...marks } = each?.(bar, i) ?? {};
    return (
      <i
        key={bar.id}
        data-bar={bar.id}
        {...marks}
        style={{ ...barStyle(bar, i), ...style }}
      >
        {names && (
          <span className="b-cap">
            <Logo id={bar.id} />
            <b>{names[bar.id]}</b>
          </span>
        )}
      </i>
    );
  });
}

/** Slots that spell a word inside a wall with `b-word`; see `spell` for how it is written. */
export function spelling(word: string) {
  const { letters, sum } = spell(word);
  return {
    wall: { "--sum": sum } as CSSProperties,
    each: (_: Bar, i: number): SlotProps => ({
      "data-text": letters[i].text,
      style: {
        "--from": letters[i].from,
        "--wide": letters[i].wide,
      } as CSSProperties,
    }),
  };
}
