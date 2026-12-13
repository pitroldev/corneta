import { afterEach, expect, it, vi } from "vitest";
import { api } from "./api";
import { buildI18n } from "./i18n/core";
import { en } from "./i18n/en";
import { saveMarker } from "./saveMarker";
import { toast } from "./toast";

vi.mock("./api", () => ({ api: { markMoment: vi.fn() } }));
vi.mock("./toast", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
const i18n = buildI18n("en", en);

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

it("coalesces concurrent marker requests and reports the time of the original action", async () => {
  vi.useFakeTimers();
  const clicked = new Date(2026, 1, 1, 15, 20, 45);
  vi.setSystemTime(clicked);
  vi.mocked(api.markMoment).mockResolvedValueOnce([]);
  const first = saveMarker(i18n);
  const duplicate = saveMarker(i18n);
  vi.setSystemTime(clicked.getTime() + 5_000);
  await Promise.all([first, duplicate]);
  expect(api.markMoment).toHaveBeenCalledTimes(1);
  expect(toast.success).toHaveBeenCalledExactlyOnceWith(
    "15:20:45 · " + en["golive.toast.markerSaved"],
  );
});

it("reports a failed request without claiming success and accepts the next action", async () => {
  vi.mocked(api.markMoment)
    .mockRejectedValueOnce(new Error("Unavailable"))
    .mockResolvedValueOnce([{ platform: "twitch", outcome: "failed" }]);
  await saveMarker(i18n);
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(en["live.markFail"]);
  expect(toast.success).not.toHaveBeenCalled();
  await saveMarker(i18n);
  expect(api.markMoment).toHaveBeenCalledTimes(2);
  expect(toast.success).toHaveBeenCalledTimes(1);
  expect(toast.info).toHaveBeenCalledTimes(1);
});
