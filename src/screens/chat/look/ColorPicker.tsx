import { Pipette } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Slider } from "../../../components/Slider";
import { Button, Input } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import { draftInputProps, useDraft } from "../../../lib/useDraft";
import { fromHsl, HEX, toHsl } from "../../../overlay/color";

interface Hsv {
  h: number;
  s: number;
  v: number;
}
const RAINBOW =
  "linear-gradient(to right,#f00,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00)";
const KEYS: Record<string, readonly [s: number, v: number]> = {
  ArrowLeft: [-0.04, 0],
  ArrowRight: [0.04, 0],
  ArrowUp: [0, 0.04],
  ArrowDown: [0, -0.04],
};

function toHsv(hex: string): Hsv {
  const [h, s, l] = toHsl(hex);
  const v = l + s * Math.min(l, 1 - l);
  return { h, s: v ? 2 * (1 - l / v) : 0, v };
}
function hexOf({ h, s, v }: Hsv): string {
  const l = v * (1 - s / 2);
  const room = Math.min(l, 1 - l);
  return fromHsl(h, room ? (v - l) / room : 0, l);
}

const unit = (n: number) => Math.min(1, Math.max(0, n));
const percent = (n: number) => `${Math.round(n * 100)}%`;

function cleanHex(typed: string): string | undefined {
  const [, digits = ""] = typed.trim().match(/^#?([\da-f]{3,6})$/i) ?? [];
  const full =
    digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  return HEX.test(`#${full}`) ? `#${full.toLowerCase()}` : undefined;
}

interface EyeDropperWindow {
  EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> };
}

export function ColorPicker({
  value,
  onPreview,
  onChange,
}: {
  value: string;
  /** Receives every colour while dragging; null means the drag was given up. */
  onPreview: (hex: string | null) => void;
  onChange: (hex: string) => void;
}) {
  const t = useT();
  // Grays have no hue and black has no saturation, so what the hand left there is kept here.
  const [held, setHeld] = useState({
    ...toHsv(value),
    hex: value,
    live: false,
  });
  const color =
    held.live || held.hex === value
      ? held
      : { ...toHsv(value), hex: value, live: false };
  const pick = (part: Partial<Hsv>, done: boolean) => {
    const next = { ...color, ...part };
    const hex = hexOf(next);
    setHeld({ ...next, hex, live: !done });
    if (done) onChange(hex);
    else onPreview(hex);
  };
  const giveUp = () => {
    setHeld((last) => ({ ...last, live: false }));
    onPreview(null);
  };
  // Escape can close this in the middle of a drag, and the colour would stay as a preview for good.
  const drop = useRef<(() => void) | null>(null);
  useEffect(() => {
    drop.current = color.live ? () => onPreview(null) : null;
  });
  useEffect(() => () => drop.current?.(), []);

  const at = (e: PointerEvent<HTMLElement>) => {
    const pad = e.currentTarget.getBoundingClientRect();
    return {
      s: unit((e.clientX - pad.left) / pad.width),
      v: 1 - unit((e.clientY - pad.top) / pad.height),
    };
  };
  const nudge = (e: KeyboardEvent) => {
    const by = KEYS[e.key];
    if (!by) return;
    e.preventDefault();
    pick({ s: unit(color.s + by[0]), v: unit(color.v + by[1]) }, true);
  };

  const typed = useDraft(value, onChange, (text) => cleanHex(text) ?? value);
  const { EyeDropper } = window as EyeDropperWindow;
  const pickFromScreen = async () => {
    // Giving up rejects like a failure does; either way there is no colour to use.
    const found = await new EyeDropper!().open().catch(() => null);
    if (found && HEX.test(found.sRGBHex)) onChange(found.sRGBHex.toLowerCase());
  };

  return (
    <div className="flex flex-col gap-3 rounded-md border-2 border-border-soft bg-surface p-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("look.colors.pad")}
        aria-valuenow={Math.round(color.s * 100)}
        aria-valuetext={`${percent(color.s)}, ${percent(color.v)}`}
        onPointerDown={(e) => {
          if (e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(at(e), false);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            pick(at(e), false);
        }}
        onPointerUp={(e) => {
          if (color.live) pick(at(e), true);
        }}
        onPointerCancel={giveUp}
        onKeyDown={nudge}
        className="relative h-28 cursor-crosshair touch-none rounded-md"
        style={{
          background: `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),hsl(${color.h} 100% 50%)`,
        }}
      >
        <span
          className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white outline-2 outline-black"
          style={{
            left: percent(color.s),
            top: percent(1 - color.v),
            background: color.hex,
          }}
        />
      </div>
      <Slider
        value={Math.round(color.h)}
        min={0}
        max={359}
        track={RAINBOW}
        showValue={false}
        formatValue={(h) => `${h}°`}
        onPreview={(h) => (h === null ? giveUp() : pick({ h }, false))}
        onChange={(h) => pick({ h }, true)}
        aria-label={t("look.colors.hue")}
      />
      <div className="flex gap-2">
        <Input
          {...draftInputProps(typed)}
          value={color.live ? color.hex : typed.value}
          maxLength={7}
          spellCheck={false}
          aria-label={t("look.colors.hex")}
          className="h-9 min-w-0 flex-1 font-mono uppercase"
        />
        {EyeDropper && (
          <Button
            size="sm"
            className="h-9"
            title={t("look.colors.pick")}
            onClick={() => void pickFromScreen()}
          >
            <Pipette className="size-4" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
