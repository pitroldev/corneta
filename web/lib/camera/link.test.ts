import { describe, expect, it } from "vitest";
import { answerOf, keyOf, readLink } from "./link";

/** The same link is in src-tauri/src/phone_camera/link.rs. Phones have links like it, so it always works. */
const LINK =
  "AQLAqAAMCgAABRzlA9Zt0Ig1wco_EozOrNHzGslBYwlrIPRFroQoW8CDLXIAAQIDBAUGBwgJCgsMDQ4P";

/** A link to other addresses, or of a version that this page may not know. */
function linkTo(addresses: string[], version = 1) {
  const bytes = [
    version,
    addresses.length,
    ...addresses.flatMap((address) => address.split(".").map(Number)),
    ...Array<number>(2 + 32 + 16).fill(7),
  ];
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

describe("the link of the phone camera", () => {
  it("says where the computer is and proves that the phone read the code", () => {
    const link = readLink(`#${LINK}`)!;
    expect(link).toEqual(readLink(LINK));
    expect(link.addresses).toEqual(["192.168.0.12", "10.0.0.5"]);
    expect(link.port).toBe(7397);
    expect(keyOf(link)).toBe("AAECAwQFBgcICQoLDA0ODw");
  });

  it("becomes the answer that the computer would give", () => {
    const answer = answerOf(readLink(LINK)!).split("\r\n");
    expect(answer).toContain("a=ice-pwd:000102030405060708090a0b0c0d0e0f");
    expect(answer).toContain(
      "a=fingerprint:sha-256 03:D6:6D:D0:88:35:C1:CA:3F:12:8C:CE:AC:D1:F3:1A:C9:41:63:09:6B:20:F4:45:AE:84:28:5B:C0:83:2D:72",
    );
    expect(answer.filter((line) => line.startsWith("a=candidate"))).toEqual([
      "a=candidate:0 1 udp 2130706431 192.168.0.12 7397 typ host",
      "a=candidate:0 1 tcp 1518280447 192.168.0.12 7397 typ host tcptype passive",
      "a=candidate:1 1 udp 2130706430 10.0.0.5 7397 typ host",
      "a=candidate:1 1 tcp 1518280446 10.0.0.5 7397 typ host tcptype passive",
    ]);
  });

  it("never takes the camera out of the house", () => {
    const inside = ["10.1.2.3", "172.16.0.1", "172.31.255.1", "192.168.15.4"];
    const outside = ["8.8.8.8", "172.15.0.1", "172.32.0.1", "192.169.0.1"];
    expect(readLink(linkTo(inside))?.addresses).toEqual(inside);
    for (const address of [...outside, "127.0.0.1", "169.254.1.1", "0.0.0.0"])
      expect(readLink(linkTo([address])), address).toBeNull();
    expect(readLink(linkTo(["8.8.8.8", "10.1.2.3"]))?.addresses).toEqual([
      "10.1.2.3",
    ]);
  });

  it("is refused when it is broken or from the future", () => {
    for (const broken of [
      "",
      "#",
      "ligar",
      "não é um link",
      LINK.slice(0, -4),
      `${LINK}AAAA`,
      linkTo([]),
      linkTo(["10.0.0.1"], 2),
    ])
      expect(readLink(broken), broken).toBeNull();
  });
});
