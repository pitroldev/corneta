/** Seven notes of a major scale, low enough to still sound like a vuvuzela. */
export const NOTES = [0, 2, 4, 5, 7, 9, 11].map(
  (step) => 233.08 * 2 ** (step / 12),
);

const LOUD = 0.16;

/** A party horn: detuned reeds behind a body that rings around 700 Hz. */
export class Horn {
  private audio: AudioContext | null = null;

  /** Starts a note and returns what stops it. Without Web Audio the letters still move, in silence. */
  blow(note: number) {
    if (!("AudioContext" in window)) return () => {};
    this.audio ??= new AudioContext();
    const { audio } = this;
    void audio.resume();
    const now = audio.currentTime;
    const level = audio.createGain();
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(LOUD, now + 0.03);
    const body = audio.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 700;
    body.gain.value = 10;
    const soft = audio.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 2600;
    body.connect(soft).connect(level).connect(audio.destination);
    const reeds = [
      [1, 0.55],
      [1.006, 0.4],
      [2.002, 0.16],
    ].map(([ratio, share]) => {
      const reed = audio.createOscillator();
      reed.type = "sawtooth";
      const pitch = NOTES[note] * ratio;
      reed.frequency.setValueAtTime(pitch * 0.9, now);
      reed.frequency.exponentialRampToValueAtTime(pitch, now + 0.08);
      const mix = audio.createGain();
      mix.gain.value = share;
      reed.connect(mix).connect(body);
      reed.start(now);
      return reed;
    });
    return () => {
      const end = audio.currentTime;
      level.gain.cancelScheduledValues(end);
      level.gain.setValueAtTime(level.gain.value, end);
      level.gain.linearRampToValueAtTime(0, end + 0.16);
      for (const reed of reeds) reed.stop(end + 0.2);
    };
  }

  close() {
    void this.audio?.close();
    this.audio = null;
  }
}
