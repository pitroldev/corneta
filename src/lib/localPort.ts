const MAX_PORT = 65_535;

/** Whether a typed text is already a port, before anything is corrected. */
export function isPort(text: string): boolean {
  const port = Number(text);
  return (
    text.trim() !== "" &&
    Number.isInteger(port) &&
    port >= 1 &&
    port <= MAX_PORT
  );
}

/** The port a typed text ends as: the nearest valid one, or the one before when it is no number. */
export function typedPort(text: string, now: number): number {
  const port = Number(text);
  return text.trim() === "" || !Number.isFinite(port)
    ? now
    : Math.min(MAX_PORT, Math.max(1, Math.round(port)));
}
