import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const transientNetwork =
  /NSURLErrorDomain\s+Code=-(?:1001|1003|1004|1005|1006|1009)\b|timed out|connection (?:reset|lost)|HTTP(?: status(?: code)?[: ]*|\/\S+)?\s*(?:429|500|502|503|504)\b/i;
const maxWaitMs = 90 * 60_000;
const commandTimeoutMs = 10 * 60_000;

function xcrun(args, timeout) {
  return execFileSync("xcrun", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout,
  });
}

export async function notarize(
  upload,
  target,
  credentials,
  { run = xcrun, wait = sleep, now = Date.now, log = console.log } = {},
) {
  async function invoke(tool, action, args, deadline) {
    for (let attempt = 1; ; attempt++) {
      const timeout = deadline
        ? Math.min(commandTimeoutMs, deadline - now())
        : commandTimeoutMs;
      if (timeout <= 0)
        throw new Error(`Notarization timed out during ${tool} ${action}.`);
      let transient;
      try {
        return run([tool, action, ...args], timeout);
      } catch (error) {
        // Child-process errors can include the full command, credentials and tool output.
        const detail = [error.stderr, error.stdout, error.message].join("\n");
        transient = error.code === "ETIMEDOUT" || transientNetwork.test(detail);
      }
      if (!transient) throw new Error(`${tool} ${action} failed.`);
      const delay = 15_000 * 2 ** Math.min(attempt - 1, 3);
      if (deadline ? now() + delay >= deadline : attempt >= 5)
        throw new Error(`Network retries exhausted during ${tool} ${action}.`);
      log(
        `Network error during ${tool} ${action}; retrying in ${delay / 1000}s.`,
      );
      await wait(delay);
    }
  }

  async function notary(action, args, deadline) {
    const output = await invoke(
      "notarytool",
      action,
      [...args, ...credentials, "--output-format", "json"],
      deadline,
    );
    try {
      return JSON.parse(output);
    } catch {
      throw new Error(`Invalid JSON response from notarytool ${action}.`);
    }
  }

  const { id } = await notary("submit", [upload, "--no-s3-acceleration"]);
  if (
    typeof id !== "string" ||
    !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)
  )
    throw new Error("Apple did not return a valid notarization submission ID.");
  log(`Submitted ${upload} for notarization: ${id}`);

  const deadline = now() + maxWaitMs;
  for (;;) {
    if (now() >= deadline)
      throw new Error(`Timed out waiting for notarization submission ${id}.`);
    const info = await notary("info", [id], deadline);
    if (info.id !== id)
      throw new Error(`Unexpected notarization response for ${id}.`);
    if (info.status === "Accepted") break;
    if (info.status === "Invalid" || info.status === "Rejected")
      throw new Error(`Notarization ${id} returned status: ${info.status}.`);
    if (info.status !== "In Progress")
      throw new Error(`Unexpected notarization status for ${id}.`);
    await wait(Math.min(30_000, Math.max(0, deadline - now())));
  }
  await invoke("stapler", "staple", [target]);
  await invoke("stapler", "validate", [target]);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { APPLE_API_KEY_PATH, APPLE_API_KEY, APPLE_API_ISSUER } = process.env;
  const [upload, target] = process.argv.slice(2);
  if (
    !upload ||
    !target ||
    !APPLE_API_KEY_PATH ||
    !APPLE_API_KEY ||
    !APPLE_API_ISSUER
  )
    throw new Error(
      "Expected an upload, staple target and Apple notary credentials.",
    );
  await notarize(upload, target, [
    "--key",
    APPLE_API_KEY_PATH,
    "--key-id",
    APPLE_API_KEY,
    "--issuer",
    APPLE_API_ISSUER,
  ]);
}
