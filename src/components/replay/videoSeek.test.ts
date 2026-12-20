import { describe, expect, it } from "vitest";
import { createReplaySeeker } from "./videoSeek";

const segment = () => ({
  currentSrc: "first.mp4",
  currentTime: 0,
  duration: 120,
  paused: true,
  seeking: false,
  readyState: 2,
  HAVE_CURRENT_DATA: 2 as const,
});

describe("replay seeks", () => {
  it.each([true, false])(
    "accepts a new target while the previous seek has only metadata (paused = %s)",
    (paused) => {
      const video = { ...segment(), paused };
      const seeker = createReplaySeeker();
      for (let step = 1; step <= 6; step++) {
        expect(seeker.seek(video, seeker.position(video) + 10)).toBe(true);
        expect(video.currentTime).toBe(step * 10);
        video.readyState = 1;
        video.seeking = true;
        video.currentTime = 0;
      }
      expect(seeker.position(video)).toBe(60);
      video.currentSrc = "second.mp4";
      expect(seeker.seek(video, 20)).toBe(false);
      expect(video.currentTime).toBe(0);
    },
  );

  it("waits for the first frame in a new source before seeking", () => {
    const video = { ...segment(), readyState: 1 };
    const seeker = createReplaySeeker();
    expect(seeker.seek(video, 15)).toBe(false);
    expect(video.currentTime).toBe(0);
    video.readyState = 2;
    expect(seeker.seek(video, 15)).toBe(true);
    expect(video.currentTime).toBe(15);
  });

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

  it("accepts a shorter final frame without repeating the seek", () => {
    const video = { ...segment(), duration: 60 };
    const seeker = createReplaySeeker();
    seeker.seek(video, 60.035);
    expect(video.currentTime).toBe(60);
    expect(seeker.position(video)).toBe(60);
    seeker.settled(video);
    expect(video.currentTime).toBe(60);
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
