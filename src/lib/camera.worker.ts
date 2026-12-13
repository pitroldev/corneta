import { detectCamera } from "./cameraDetection";
import modelUrl from "./facefinder.bin?url";

let weights: Promise<ArrayBuffer> | undefined;
self.onmessage = async ({
  data,
}: {
  data: { gray: Uint8Array; width: number; height: number };
}) => {
  try {
    weights ??= fetch(modelUrl).then((r) => {
      if (!r.ok) throw new Error("Face model unavailable");
      return r.arrayBuffer();
    });
    self.postMessage({
      face: detectCamera(await weights, data.gray, data.width, data.height),
    });
  } catch {
    self.postMessage({ error: true });
  }
};
