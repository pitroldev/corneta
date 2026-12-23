import { beforeAll, describe, expect, it } from "vitest";
import { createFaceDetector } from "./faceDetector";

const width = 320;
const height = 180;
let detect: ReturnType<typeof createFaceDetector>;

beforeAll(async () => {
  const modelUrl = import.meta.glob<string>(
    "./face_detection_yunet_2023mar.onnx",
    { query: "?url&inline", import: "default", eager: true },
  )["./face_detection_yunet_2023mar.onnx"];
  detect = createFaceDetector(await (await fetch(modelUrl)).arrayBuffer());
});

/** A face made of ovals, given by their center and radii in face heights. */
function drawFace(centerX: number, centerY: number, size: number) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < rgba.length; i += 4) rgba.set([70, 80, 95, 255], i);
  function oval(x: number, y: number, rx: number, ry: number, color: number[]) {
    for (let row = 0; row < height; row++)
      for (let column = 0; column < width; column++)
        if (
          ((column - centerX - x * size) / (rx * size)) ** 2 +
            ((row - centerY - y * size) / (ry * size)) ** 2 <=
          1
        )
          rgba.set(color, (row * width + column) * 4);
  }
  oval(0, -0.12, 0.5, 0.58, [50, 35, 25]);
  oval(0, 0, 0.4, 0.5, [224, 172, 140]);
  for (const side of [-0.17, 0.17]) {
    oval(side, -0.17, 0.1, 0.025, [60, 40, 30]);
    oval(side, -0.07, 0.08, 0.04, [245, 245, 245]);
    oval(side, -0.07, 0.035, 0.04, [40, 30, 25]);
  }
  oval(0, 0.1, 0.06, 0.05, [190, 130, 105]);
  oval(0, 0.27, 0.15, 0.045, [170, 70, 70]);
  return rgba;
}

describe("face detector", () => {
  it("agrees with ONNX Runtime on the same model and pixels", () => {
    const faces = detect(drawFace(200, 100, 90), width, height);
    expect(faces).toHaveLength(1);
    expect(faces[0].score).toBeCloseTo(0.92, 2);
    expect(faces[0].x).toBeCloseTo(166.41, 1);
    expect(faces[0].y).toBeCloseTo(54.54, 1);
    expect(faces[0].width).toBeCloseTo(70.8, 1);
    expect(faces[0].height).toBeCloseTo(92.69, 1);
  });

  it("follows small and large faces across the frame", () => {
    for (const [x, y, size] of [
      [40, 60, 30],
      [280, 130, 50],
      [160, 90, 140],
    ]) {
      const [face] = detect(drawFace(x, y, size), width, height);
      expect(Math.abs(face.x + face.width / 2 - x)).toBeLessThan(size * 0.1);
      expect(Math.abs(face.y + face.height / 2 - y)).toBeLessThan(size * 0.15);
      expect(face.height / size).toBeGreaterThan(0.8);
      expect(face.height / size).toBeLessThan(1.25);
    }
  });

  it("finds nothing in an empty frame and rejects other models", () => {
    expect(
      detect(new Uint8ClampedArray(width * height * 4), width, height),
    ).toEqual([]);
    expect(() => createFaceDetector(new ArrayBuffer(16))).toThrow();
  });
});
