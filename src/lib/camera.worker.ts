import {
  detectCamera,
  MAX_FRAME_WIDTH,
  MIN_FRAME_ASPECT,
} from "./cameraDetection";
import modelUrl from "./facefinder.bin?url";

let weights: Promise<ArrayBuffer> | undefined;
self.onmessage = async (
  event: MessageEvent<{ gray: Uint8Array; width: number; height: number }>,
) => {
  // Dedicated workers receive browser-delivered messages with a null source and often an empty origin.
  if (
    !event.isTrusted ||
    event.source !== null ||
    (event.origin !== "" && event.origin !== self.location.origin)
  )
    return;
  const { data } = event;
  try {
    if (
      !(data?.gray instanceof Uint8Array) ||
      !Number.isInteger(data.width) ||
      !Number.isInteger(data.height) ||
      data.width <= 0 ||
      data.width > MAX_FRAME_WIDTH ||
      data.height <= 0 ||
      data.height > data.width / MIN_FRAME_ASPECT ||
      data.gray.length !== data.width * data.height
    )
      throw new Error("Invalid camera frame");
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
