/** The link in the QR that Corneta shows. Keep it aligned with src-tauri/src/phone_camera/link.rs. */

export interface ComputerLink {
  /** Where the computer may be on the local network. */
  addresses: string[];
  port: number;
  /** SHA-256 of the computer's certificate, which the browser checks. */
  fingerprint: Uint8Array;
  /** Proves to the computer that this phone read the code. */
  secret: Uint8Array;
}

const FINGERPRINT = 32;
const SECRET = 16;

function bytesOf(text: string): Uint8Array | null {
  if (!/^[\w-]+$/.test(text)) return null;
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return Uint8Array.from(binary, (letter) => letter.charCodeAt(0));
  } catch {
    return null;
  }
}

/** A link may come from anyone, and the camera must not leave the house because of one. */
const isPrivate = ([a, b]: Uint8Array) =>
  a === 10 || (a === 172 && b! >> 4 === 1) || (a === 192 && b === 168);

/** Reads what comes after the `#`. Phones keep their link, so every version ever made works. */
export function readLink(fragment: string): ComputerLink | null {
  const bytes = bytesOf(fragment.replace(/^#/, ""));
  if (!bytes || bytes[0] !== 1) return null;
  const port = 2 + 4 * bytes[1]!;
  if (bytes.length !== port + 2 + FINGERPRINT + SECRET) return null;
  const addresses = Array.from({ length: bytes[1]! }, (_, at) =>
    bytes.subarray(2 + 4 * at, 6 + 4 * at),
  ).filter(isPrivate);
  if (!addresses.length) return null;
  return {
    addresses: addresses.map((address) => address.join(".")),
    port: (bytes[port]! << 8) | bytes[port + 1]!,
    fingerprint: bytes.slice(port + 2, -SECRET),
    secret: bytes.slice(-SECRET),
  };
}

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));

export const keyOf = ({ secret }: ComputerLink) =>
  btoa(String.fromCharCode(...secret))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** What the computer would answer if it could be asked. All of it is known beforehand. */
export function answerOf(link: ComputerLink): string {
  const candidates = link.addresses.flatMap((address, at) => [
    `a=candidate:${at} 1 udp ${2130706431 - at} ${address} ${link.port} typ host`,
    `a=candidate:${at} 1 tcp ${1518280447 - at} ${address} ${link.port} typ host tcptype passive`,
  ]);
  return [
    "v=0",
    "o=- 0 0 IN IP4 127.0.0.1",
    "s=-",
    "t=0 0",
    "a=ice-lite",
    "a=group:BUNDLE 0",
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel",
    "c=IN IP4 0.0.0.0",
    "a=mid:0",
    "a=ice-ufrag:corneta",
    `a=ice-pwd:${hex(link.secret).join("")}`,
    `a=fingerprint:sha-256 ${hex(link.fingerprint).join(":").toUpperCase()}`,
    "a=setup:passive",
    "a=sctp-port:5000",
    "a=max-message-size:65536",
    ...candidates,
    "a=end-of-candidates",
    "",
  ].join("\r\n");
}
