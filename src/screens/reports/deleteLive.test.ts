import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setSessionAside: vi.fn(),
  deleteSession: vi.fn(),
  deleteSessionRecordings: vi.fn(),
  openSessionsDir: vi.fn(),
  openRecordingFolder: vi.fn(),
  deleted: vi.fn(),
  error: vi.fn(),
  errorAction: vi.fn(),
  stuck: vi.fn(),
}));
vi.mock("../../lib/api", () => ({
  api: mocks,
  IS_TAURI: true,
  START_CANCELLED: "corneta:start-cancelled",
}));
vi.mock("../../lib/telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
vi.mock("../../lib/toast", () => ({ toast: mocks }));
import type { EndedLive } from "../../lib/endedLive";
import { useStore } from "../../lib/store";
import type { VideoLeft } from "../../lib/types";
import { deleteLive, deleteRecording, useRecordingBack } from "./deleteLive";

const t = ((key: string, vars?: { name: string }) =>
  vars?.name ?? key) as Parameters<typeof deleteRecording>[1];
const settle = () => new Promise((resolve) => setTimeout(resolve));
/** The two ways the notice can end. */
const notice = () => {
  const [deletion] = mocks.deleted.mock.lastCall!;
  return deletion as Record<"bringBack" | "forGood", () => void>;
};
const cameBack = () => useRecordingBack.getState()["1000"] ?? 0;

beforeEach(() => {
  vi.resetAllMocks();
  useRecordingBack.setState({}, true);
  useStore.setState(useStore.getInitialState(), true);
  mocks.setSessionAside.mockResolvedValue([]);
  mocks.deleteSession.mockResolvedValue(undefined);
  mocks.deleteSessionRecordings.mockResolvedValue(undefined);
});

describe("deleting with a way back", () => {
  it("only hides the recording while the way back is on the screen", async () => {
    await expect(deleteRecording("1000", t)).resolves.toBe(true);
    expect(mocks.setSessionAside).toHaveBeenCalledWith(
      "1000",
      "recording",
      true,
    );
    expect(mocks.deleteSessionRecordings).not.toHaveBeenCalled();
    notice().forGood();
    expect(mocks.deleteSessionRecordings).toHaveBeenCalledWith("1000");
    await settle();
    expect(cameBack()).toBe(0);
    expect(mocks.errorAction).not.toHaveBeenCalled();
  });

  it("has the report read again when the recording comes back", async () => {
    await deleteRecording("1000", t);
    notice().bringBack();
    await settle();
    expect(mocks.setSessionAside).toHaveBeenLastCalledWith(
      "1000",
      "recording",
      false,
    );
    expect(cameBack()).toBe(1);
    expect(mocks.deleteSessionRecordings).not.toHaveBeenCalled();
  });

  it("shows again a recording that could not be deleted, and says so", async () => {
    mocks.deleteSessionRecordings.mockRejectedValue("in use");
    await deleteRecording("1000", t);
    notice().forGood();
    await settle();
    expect(cameBack()).toBe(1);
    expect(mocks.errorAction).toHaveBeenCalledWith(
      "replay.delete.error",
      "replay.folder",
      expect.any(Function),
    );
  });

  it("answers once for a live and the recording deleted before it", async () => {
    mocks.deleteSession.mockRejectedValueOnce("in use");
    mocks.deleteSessionRecordings.mockRejectedValue("in use");
    for (const order of [
      [0, 1],
      [1, 0],
    ]) {
      mocks.deleted.mockClear();
      mocks.errorAction.mockClear();
      mocks.deleteSession.mockRejectedValueOnce("in use");
      await deleteRecording("1000", t);
      await deleteLive("1000", "Live", t, vi.fn());
      const notices = mocks.deleted.mock.calls.map(([deletion]) => deletion);
      for (const at of order) notices[at].forGood();
      await settle();
      expect(mocks.deleteSessionRecordings).not.toHaveBeenCalled();
      expect(mocks.errorAction.mock.calls.map(([said]) => said)).toEqual([
        "reports.detail.delete.error",
      ]);
    }

    // The live came back, and the recording is still on its way out.
    await deleteRecording("1000", t);
    const { forGood } = notice();
    await deleteLive("1000", "Live", t, vi.fn());
    notice().bringBack();
    await settle();
    forGood();
    expect(mocks.deleteSessionRecordings).toHaveBeenCalledWith("1000");
    await settle();
  });

  it("deletes the recording at last when the live that took it along comes back", async () => {
    const live = () => deleteLive("1000", "Live", t, vi.fn());
    const called = () => mocks.deleteSessionRecordings.mock.calls.length;
    /** The time to bring the recording back is over, and the live answers for it now. */
    const recordingOver = async (forGood = notice().forGood) => {
      mocks.deleteSessionRecordings.mockClear();
      forGood();
      await settle();
      expect(called()).toBe(0);
    };

    await deleteRecording("1000", t);
    const { forGood } = notice();
    let refuse = (_: string) => {};
    mocks.setSessionAside.mockReturnValueOnce(
      new Promise((_, reject) => (refuse = reject)),
    );
    const asked = live();
    await recordingOver(forGood);
    refuse("on air");
    await expect(asked).resolves.toBe(false);
    expect(called()).toBe(1);

    await deleteRecording("1000", t);
    const recording = notice();
    await live();
    await recordingOver(recording.forGood);
    mocks.setSessionAside.mockRejectedValueOnce("the list is in use");
    notice().bringBack();
    await settle();
    expect(called()).toBe(0);
    const [, , again] = mocks.stuck.mock.lastCall!;
    again();
    await settle();
    expect(called()).toBe(1);

    // Both asked at the same time, and the live was first.
    await deleteRecording("1000", t);
    let done = () => {};
    mocks.deleteSessionRecordings.mockClear();
    mocks.deleteSessionRecordings.mockReturnValueOnce(
      new Promise<void>((resolve) => (done = resolve)),
    );
    notice().forGood();
    await live();
    done();
    await settle();
    expect(called()).toBe(1);
    notice().bringBack();
    await settle();
    expect(called()).toBe(2);

    await deleteRecording("1000", t);
    const last = notice();
    await live();
    await recordingOver(last.forGood);
    notice().forGood();
    await settle();
    expect(mocks.deleteSession).toHaveBeenCalledWith("1000");
    expect(called()).toBe(0);
  });

  it("deletes nothing that could not leave the screen", async () => {
    mocks.setSessionAside.mockRejectedValue("on air");
    await expect(deleteRecording("1000", t)).resolves.toBe(false);
    await expect(deleteLive("1000", "Live", t, vi.fn())).resolves.toBe(false);
    expect(mocks.deleted).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledTimes(2);
    mocks.setSessionAside.mockResolvedValue([]);
    await expect(deleteLive("1000", "Live", t, vi.fn())).resolves.toBe(true);
    notice().forGood();
    await settle();
  });

  it("says where each video that it does not touch stays", async () => {
    const left: VideoLeft[] = [
      { kind: "away", folder: "E:\\Lives" },
      { kind: "namesake", folder: "D:\\Videos" },
    ];
    mocks.setSessionAside.mockResolvedValue(left);
    const tell = ((key: string, vars?: { folder: string }) =>
      `${key} ${vars?.folder}`) as unknown as typeof t;
    for (const deleteIt of [
      () => deleteLive("1000", "Live", tell, vi.fn()),
      () => deleteRecording("1000", tell),
    ]) {
      await deleteIt();
      expect(mocks.deleted.mock.lastCall![0]).toMatchObject({
        notes: [
          "replay.delete.away E:\\Lives",
          "replay.delete.namesake D:\\Videos",
        ],
      });
      notice().forGood();
      await settle();
    }
  });

  it("takes a second click before it leaves the screen as the same one", async () => {
    const clicks = [1, 2].map(() => deleteLive("1000", "Live", t, vi.fn()));
    await expect(Promise.all(clicks)).resolves.toEqual([true, false]);
    expect(mocks.setSessionAside).toHaveBeenCalledOnce();
    expect(mocks.deleted).toHaveBeenCalledOnce();

    // Once it is back it can be deleted again.
    notice().bringBack();
    await settle();
    await expect(deleteLive("1000", "Live", t, vi.fn())).resolves.toBe(true);
    notice().forGood();
    await settle();
    expect(mocks.deleteSession).toHaveBeenCalledOnce();
  });

  it("keeps the way back when it could not be brought back", async () => {
    const onBack = vi.fn();
    await deleteLive("1000", "Live", t, onBack);
    mocks.setSessionAside.mockRejectedValueOnce("disk full");
    notice().bringBack();
    await settle();
    const [said, label, again] = mocks.stuck.mock.lastCall!;
    expect([said, label]).toEqual(["disk full", "core.undo.retry"]);
    expect(onBack).not.toHaveBeenCalled();
    // It is out of the notice that ends by deleting what it holds.
    expect(mocks.deleted).toHaveBeenCalledOnce();
    expect(mocks.deleteSession).not.toHaveBeenCalled();
    await expect(deleteLive("1000", "Live", t, vi.fn())).resolves.toBe(false);
    mocks.setSessionAside.mockRejectedValueOnce("disk full");
    again();
    await settle();
    expect(mocks.stuck).toHaveBeenCalledTimes(2);
    again();
    await settle();
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("takes the summary of the live that has just ended with it, and brings it back", async () => {
    const ended = { id: "1000", airedAt: 1_050 } as EndedLive;
    const shown = () => useStore.getState().ended;
    useStore.setState({ ended });
    await deleteLive("500", "Another", t, vi.fn());
    expect(shown()).toBe(ended);

    await deleteLive("1000", "Live", t, vi.fn());
    expect(shown()).toBeNull();
    notice().bringBack();
    await settle();
    expect(shown()).toBe(ended);

    // Another live is on the air by the time it comes back.
    await deleteLive("1000", "Live", t, vi.fn());
    const { snapshot } = useStore.getState();
    useStore.setState({ snapshot: { ...snapshot, state: "live" } });
    notice().bringBack();
    await settle();
    expect(shown()).toBeNull();
  });

  it("keeps the order of the clicks when the disk answers the first one last", async () => {
    let answer!: () => void;
    const slow = new Promise<VideoLeft[]>((resolve) => {
      answer = () => resolve([]);
    });
    mocks.setSessionAside.mockReturnValueOnce(slow);
    const first = deleteLive("1000", "First", t, vi.fn());
    await deleteLive("2000", "Second", t, vi.fn());
    answer();
    await first;
    const [[early], [late]] = mocks.deleted.mock.calls;
    expect([early, late].map(({ message }) => message)).toEqual([
      "Second",
      "First",
    ]);
    expect(late.at).toBeLessThan(early.at);
    for (const { forGood } of [early, late]) forGood();
    await settle();
  });

  it("brings a live back to the list, or deletes it once nobody can", async () => {
    const onBack = vi.fn();
    await deleteLive("1000", "Live", t, onBack);
    notice().bringBack();
    await settle();
    expect(onBack).toHaveBeenCalledOnce();
    mocks.deleteSession.mockRejectedValue("in use");
    await deleteLive("1000", "Live", t, onBack);
    notice().forGood();
    await settle();
    expect(mocks.deleteSession).toHaveBeenCalledWith("1000");
    expect(mocks.errorAction).toHaveBeenCalledOnce();
  });
});
