import { describe, expect, it } from "vitest";
import { defaultConfig, makeTarget } from "./factory";
import { canLowerBitrate, PROTECTIONS, protectionsOn } from "./protections";

describe("protections", () => {
  it("counts the ones that are on, whatever their group", () => {
    const { settings } = defaultConfig();
    const off = Object.fromEntries(
      PROTECTIONS.map((item) => [item.setting, false]),
    );
    expect(protectionsOn({ ...settings, ...off })).toBe(0);
    expect(
      protectionsOn({
        ...settings,
        ...off,
        brbEnabled: true,
        silentAudioAlert: true,
      }),
    ).toBe(2);
  });

  it("only promises to lower the bitrate of a video Corneta makes", () => {
    const config = {
      ...defaultConfig(),
      targets: [{ ...makeTarget("twitch"), enabled: true }],
    };
    expect(canLowerBitrate({ ...config, mode: "passthrough" })).toBe(false);
    expect(canLowerBitrate({ ...config, mode: "per-platform" })).toBe(true);
    expect(
      canLowerBitrate({
        ...config,
        mode: "per-platform",
        targets: [{ ...config.targets[0], enabled: false }],
      }),
    ).toBe(false);
  });

  it("counts the videos Smart makes because of what OBS sends", () => {
    const target = { ...makeTarget("twitch"), enabled: true };
    const config = {
      ...defaultConfig(),
      mode: "hybrid" as const,
      targets: [target],
    };
    expect(canLowerBitrate(config)).toBe(false);
    expect(canLowerBitrate(config, { smartTranscodes: [target.id] })).toBe(
      true,
    );
    expect(canLowerBitrate(config, { sourceCodec: "av1" })).toBe(true);
  });
});
