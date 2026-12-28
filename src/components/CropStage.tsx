import { useId } from "react";
import type { CropRegion } from "../lib/reframe";

/**
 * Dims the stage outside every crop. A mask keeps the overlap of two crops clear; one shadow
 * per box would dim the other box, and an even-odd path would dim their overlap.
 */
export function OutsideShade({
  regions,
  dim = 0.55,
}: {
  regions: CropRegion[];
  dim?: number;
}) {
  // useId yields characters that a url(#…) reference does not accept.
  const maskId = `reframe-shade-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      <defs>
        <mask id={maskId}>
          <rect width="100" height="100" fill="white" />
          {regions.map((r) => (
            <rect
              key={r.id}
              x={r.left * 100}
              y={r.top * 100}
              width={r.w * 100}
              height={r.h * 100}
              fill="black"
            />
          ))}
        </mask>
      </defs>
      <rect
        width="100"
        height="100"
        fill={`rgba(11,8,5,${dim})`}
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}

export function GhostScene() {
  return (
    <svg
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      <circle
        cx="160"
        cy="78"
        r="60"
        fill="var(--color-brass)"
        opacity="0.07"
      />
      <g fill="var(--color-ink-faint)" opacity="0.22">
        <circle cx="160" cy="74" r="30" />
        <path d="M104 182 C104 142 130 120 160 120 C190 120 216 142 216 182 Z" />
      </g>
      <line
        x1="20"
        y1="150"
        x2="300"
        y2="150"
        stroke="var(--color-ink-faint)"
        strokeWidth="1.5"
        opacity="0.2"
        strokeDasharray="5 6"
      />
    </svg>
  );
}
