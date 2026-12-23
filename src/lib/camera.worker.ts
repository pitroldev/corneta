import { MAX_FRAME_SIDE } from "./cameraDetection";
import modelUrl from "./face_detection_yunet_2023mar.onnx?url";
import { createFaceDetector } from "./faceDetector";

let detector: Promise<ReturnType<typeof createFaceDetector>> | undefined;
self.onmessage = async (
  event: MessageEvent<{
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
  }>,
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
      !(data?.rgba instanceof Uint8ClampedArray) ||
      !Number.isInteger(data.width) ||
      !Number.isInteger(data.height) ||
      data.width <= 0 ||
      data.height <= 0 ||
      Math.max(data.width, data.height) > MAX_FRAME_SIDE ||
      data.rgba.length !== data.width * data.height * 4
    )
      throw new Error("Invalid camera frame");
    const { rgba, width, height } = data;
    detector ??= fetch(modelUrl).then(async (response) => {
      if (!response.ok) throw new Error("Face model unavailable");
      return createFaceDetector(await response.arrayBuffer());
    });
    const faces = (await detector)(rgba, width, height);
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++)
      gray[i] =
        (rgba[4 * i] * 77 + rgba[4 * i + 1] * 150 + rgba[4 * i + 2] * 29) >> 8;
    self.postMessage({ faces, gray }, { transfer: [gray.buffer] });
  } catch {
    self.postMessage({ error: true });
  }
};
