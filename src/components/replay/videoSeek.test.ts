import { describe, expect, it } from "vitest";
import { createReplaySeeker } from "./videoSeek";

const segment = () => ({
  currentSrc: "first.mp4",
  currentTime: 0,
  paused: true,
  seeking: false,
});

describe("paused replay seeks", () => {
  it("keeps the latest requested position and retries a missed seek once", () => {
    const video = segment();
    const seeker = createReplaySeeker();
    seeker.seek(video, 1);
    seeker.seek(video, 2);
    video.currentTime = 0;
    video.seeking = true;
    seeker.settled(video);
    expect(video.currentTime).toBe(0);
    expect(seeker.position(video)).toBe(2);
    video.seeking = false;
    seeker.settled(video);
    expect(video.currentTime).toBe(2);
    video.currentTime = 0;
    seeker.settled(video);
    expect(video.currentTime).toBe(0);
    expect(seeker.position(video)).toBe(0);
  });

  it("leaves another segment and a video that has resumed playing alone", () => {
    const video = segment();
    const seeker = createReplaySeeker();
    seeker.seek(video, 1);
    video.currentSrc = "second.mp4";
    video.currentTime = 0.3;
    seeker.settled(video);
    expect(seeker.position(video)).toBe(0.3);
    seeker.seek(video, 2);
    video.paused = false;
    video.currentTime = 2.5;
    seeker.settled(video);
    expect(video.currentTime).toBe(2.5);
  });

  it("leaves the initial frame at zero without starting a media seek", () => {
    const video = {
      ...segment(),
      get currentTime() {
        return 0;
      },
      set currentTime(_seconds: number) {
        throw new Error("Unexpected media seek");
      },
    };
    createReplaySeeker().seek(video, 0);
  });
});
