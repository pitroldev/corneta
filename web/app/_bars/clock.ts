const pad = (value: number) => String(Math.floor(value)).padStart(2, "0");

/** Time on air the way streaming apps show it, with hours only when there are any. */
export function onAir(seconds: number) {
  const s = Math.max(0, seconds);
  const hours = Math.floor(s / 3600);
  const rest = `${pad((s % 3600) / 60)}:${pad(s % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}
