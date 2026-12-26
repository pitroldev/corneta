import { ImageUp } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import type { Colors } from "../../../overlay/edit";
import { colorName, PALETTES, strongColors } from "../../../overlay/surprise";
import { Field, Group, Swatch } from "./controls";
import { Paint } from "./Options";
import { useStudio } from "./studio";

/** Enough to tell a logo's colours apart without reading every pixel of a photo. */
const SAMPLE = 96;

async function colorsOf(file: File): Promise<string[]> {
  const picture = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SAMPLE;
  const paper = canvas.getContext("2d", { willReadFrequently: true })!;
  // Smoothing would make up colours where two of the logo's meet.
  paper.imageSmoothingEnabled = false;
  paper.drawImage(picture, 0, 0, SAMPLE, SAMPLE);
  picture.close();
  return strongColors(paper.getImageData(0, 0, SAMPLE, SAMPLE));
}

export function ColorsSection() {
  const t = useT();
  const { look, own, set, sketchLook, reset } = useStudio();
  const [found, setFound] = useState<string[]>([]);
  const [problem, setProblem] = useState<"none" | "bad" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const spoken = (hex: string) => t(`chat.color.${colorName(hex)}`);

  const readLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const field = e.target;
    const file = field.files?.[0];
    // The same file can be chosen twice in a row.
    field.value = "";
    if (!file) return;
    const colors = await colorsOf(file).catch(() => null);
    setProblem(colors ? (colors.length ? null : "none") : "bad");
    if (!colors?.length) return;
    setFound(colors);
    const [accent, accent2] = colors;
    set({ accent, ...(accent2 && { accent2 }) });
  };

  const row = (id: "accent" | "accent2", from: readonly string[]) => (
    <Paint
      label={t(`look.opt.${id}`)}
      value={look[id]}
      tokens={[...new Set([...found, ...from])]}
      named={spoken}
      onReset={id in own ? () => reset([id]) : undefined}
      onPreview={(hex) => sketchLook(hex ? { [id]: hex } : null)}
      onChange={(hex) => set({ [id]: hex }, id)}
    />
  );
  return (
    <>
      <Group>
        <Field label={t("look.colors.palettes")}>
          <div className="grid grid-cols-8 gap-1.5">
            {PALETTES.map((pair) => (
              <Pair
                key={pair.join()}
                pair={pair}
                label={t("look.colors.pair", {
                  first: spoken(pair[0]),
                  second: spoken(pair[1]),
                })}
                on={look.accent === pair[0] && look.accent2 === pair[1]}
                onPick={() => set({ accent: pair[0], accent2: pair[1] })}
              />
            ))}
          </div>
        </Field>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => void readLogo(e)}
        />
        <Button size="sm" onClick={() => input.current?.click()}>
          <ImageUp className="size-4" aria-hidden />
          {t("look.colors.image")}
        </Button>
        {problem && (
          <p role="alert" className="text-xs font-semibold text-warn">
            {t(`look.colors.image.${problem}`)}
          </p>
        )}
      </Group>
      <Group>
        {row("accent", ["#ffb323", "#ff4fa3", "#7c5cff", "#2fd6c3", "#ff5a36"])}
        {row("accent2", [
          "#ff5a36",
          "#ffd23f",
          "#2bd9ff",
          "#b7f34d",
          "#ffffff",
        ])}
      </Group>
    </>
  );
}

function Pair({
  pair: [first, second],
  label,
  on,
  onPick,
}: {
  pair: Colors;
  label: string;
  on: boolean;
  onPick: () => void;
}) {
  return (
    <Swatch
      label={label}
      background={`linear-gradient(135deg,${first} 50%,${second} 50%)`}
      className="aspect-square"
      on={on}
      onClick={onPick}
    />
  );
}
