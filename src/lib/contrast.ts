function luminance(rgb: number[]) {
  const channels = rgb.map((component) => {
    const c = component / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function rgb(hex: string) {
  const raw = hex.replace(/^#/, "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

export function readableOn(hex: string) {
  const l = luminance(rgb(hex) ?? [0, 0, 0]);
  return (l + 0.05) / (luminance([26, 18, 10]) + 0.05) > 1.05 / (l + 0.05)
    ? "#1a120a"
    : "#ffffff";
}

export function readableInk(hex: string, light: boolean) {
  let color = rgb(hex);
  if (!color) return "var(--color-ink)";
  const surface = luminance(light ? [227, 214, 184] : [46, 35, 20]);
  for (let i = 0; i < 16; i++) {
    const l = luminance(color);
    if ((Math.max(surface, l) + 0.05) / (Math.min(surface, l) + 0.05) >= 4.5)
      break;
    color = color.map((c) => Math.round(c * 0.85 + (light ? 0 : 255) * 0.15));
  }
  return "rgb(" + color.join(" ") + ")";
}
