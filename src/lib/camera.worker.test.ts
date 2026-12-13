import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("only processes trusted, bounded camera frames from the dedicated worker channel", async () => {
  const origin = "https://corneta.test";
  const worker = {
    location: { origin },
    postMessage: vi.fn(),
    onmessage: vi.fn(),
  };
  const modelUrl = import.meta.glob<string>("./facefinder.bin", {
    query: "?url&inline",
    import: "default",
    eager: true,
  })["./facefinder.bin"];
  const fetchInlineModel = globalThis.fetch;
  const fetchModel = vi.fn(() => fetchInlineModel(modelUrl));
  vi.stubGlobal("self", worker);
  vi.stubGlobal("fetch", fetchModel);
  await import("./camera.worker");

  const data = { width: 160, height: 90, gray: new Uint8Array(160 * 90) };
  const event = { origin: "", source: null, isTrusted: true, data };
  await worker.onmessage({ ...event, origin: "https://other.test" });
  await worker.onmessage({ ...event, source: {} });
  await worker.onmessage({ ...event, isTrusted: false });
  expect(worker.postMessage).not.toHaveBeenCalled();

  for (const invalid of [
    null,
    { ...data, gray: [] },
    { ...data, height: 91 },
    { width: 961, height: 1, gray: new Uint8Array(961) },
    { width: 1, height: 3, gray: new Uint8Array(3) },
  ]) {
    worker.postMessage.mockClear();
    await worker.onmessage({ ...event, data: invalid });
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ error: true });
  }
  expect(fetchModel).not.toHaveBeenCalled();
  for (const sender of ["", origin]) {
    worker.postMessage.mockClear();
    await worker.onmessage({ ...event, origin: sender });
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ face: null });
  }
  expect(fetchModel).toHaveBeenCalledOnce();
});
