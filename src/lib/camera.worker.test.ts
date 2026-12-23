import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("only processes trusted, bounded camera frames from the dedicated worker channel", async () => {
  const origin = "https://corneta.test";
  const worker = {
    location: { origin },
    postMessage: vi.fn(),
    onmessage: vi.fn(),
  };
  const modelUrl = import.meta.glob<string>(
    "./face_detection_yunet_2023mar.onnx",
    { query: "?url&inline", import: "default", eager: true },
  )["./face_detection_yunet_2023mar.onnx"];
  const fetchInlineModel = globalThis.fetch;
  const fetchModel = vi.fn(() => fetchInlineModel(modelUrl));
  vi.stubGlobal("self", worker);
  vi.stubGlobal("fetch", fetchModel);
  await import("./camera.worker");

  const pixels = (count: number) => new Uint8ClampedArray(count * 4);
  const data = { width: 160, height: 90, rgba: pixels(160 * 90).fill(100) };
  const event = { origin: "", source: null, isTrusted: true, data };
  await worker.onmessage({ ...event, origin: "https://other.test" });
  await worker.onmessage({ ...event, source: {} });
  await worker.onmessage({ ...event, isTrusted: false });
  expect(worker.postMessage).not.toHaveBeenCalled();

  for (const invalid of [
    null,
    { ...data, rgba: [] },
    { ...data, height: 91 },
    { width: 961, height: 1, rgba: pixels(961) },
    { width: 1, height: 961, rgba: pixels(961) },
  ]) {
    worker.postMessage.mockClear();
    await worker.onmessage({ ...event, data: invalid });
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ error: true });
  }
  expect(fetchModel).not.toHaveBeenCalled();
  for (const sender of ["", origin]) {
    worker.postMessage.mockClear();
    await worker.onmessage({ ...event, origin: sender });
    const gray = new Uint8Array(160 * 90).fill(100);
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith(
      { faces: [], gray },
      { transfer: [gray.buffer] },
    );
  }
  expect(fetchModel).toHaveBeenCalledOnce();
});
