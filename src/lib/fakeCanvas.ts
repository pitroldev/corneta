/** A canvas for tests: it draws nothing and keeps what it was asked to draw. */
export interface DrawnText {
  text: string;
  x: number;
  y: number;
  size: number;
  align: string;
  width: number;
  color: string;
}

/** Every glyph is 0.6 em wide, so layout limits can be checked exactly. */
export class FakeContext {
  font = "10px sans-serif";
  fillStyle: string = "#000";
  textAlign = "start";
  textBaseline = "alphabetic";
  cleared: number[] = [];
  readonly texts: DrawnText[] = [];
  readonly rects: { x: number; y: number; width: number; height: number }[] =
    [];

  private get size() {
    return Number(/(\d+)px/.exec(this.font)?.[1]);
  }

  measureText(text: string) {
    return {
      width: text.length * this.size * 0.6,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxAscent: this.size * 0.5,
      actualBoundingBoxDescent: this.size * 0.25,
    };
  }

  fillText(text: string, x: number, y: number) {
    this.texts.push({
      text,
      x,
      y,
      size: this.size,
      align: this.textAlign,
      width: this.measureText(text).width,
      color: this.fillStyle,
    });
  }

  fillRect(x: number, y: number, width: number, height: number) {
    this.rects.push({ x, y, width, height });
  }

  clearRect(...area: number[]) {
    this.cleared = area;
  }

  beginPath() {}
  moveTo(..._to: number[]) {}
  arcTo(..._by: number[]) {}
  closePath() {}
  arc() {}
  fill() {}
  stroke() {}
  strokeRect() {}
  save() {}
  restore() {}
  translate(..._to: number[]) {}
  rotate(_by: number) {}
  scale() {}
  clip() {}
  rect() {}
  drawImage(..._placed: unknown[]) {}
}

/** Everything a drawing asks of the canvas, in order. */
export function logged(
  context: FakeContext,
  log: unknown[],
): CanvasRenderingContext2D {
  return new Proxy(context, {
    get(target, key) {
      const value = Reflect.get(target, key) as unknown;
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        if (key !== "measureText") log.push([key, ...args]);
        return (value as (...args: unknown[]) => unknown).apply(target, args);
      };
    },
    set(target, key, value) {
      log.push([key, value]);
      return Reflect.set(target, key, value);
    },
  }) as unknown as CanvasRenderingContext2D;
}

/** Changes whenever a drawing does, without keeping thousands of strokes in a file. */
export async function digestOf(log: readonly unknown[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(log));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash).slice(0, 8)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
