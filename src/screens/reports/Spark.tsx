import { memo, useMemo } from "react";
import { sparkShape } from "../../lib/audienceCurve";

/** The audience of a live in the size of a word; its place stays empty when nobody counted it. */
export const Spark = memo(function Spark({
  values,
  width,
  height,
}: {
  values: readonly (number | null)[] | undefined;
  width: number;
  height: number;
}) {
  const shape = useMemo(
    () => sparkShape(values, width, height),
    [values, width, height],
  );
  return (
    <svg
      width={width}
      height={height + 4}
      viewBox={`0 -2 ${width} ${height + 4}`}
      className="shrink-0 overflow-visible"
      aria-hidden
    >
      {shape && (
        <>
          <path d={shape.area} fill="var(--color-brass)" opacity=".1" />
          <path
            d={shape.line}
            fill="none"
            stroke="var(--color-brass)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
});
