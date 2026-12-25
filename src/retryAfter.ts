/** Milliseconds until a `Retry-After` value (seconds or HTTP-date), or undefined when it does not parse. */
export function retryAfterMs(value?: string): number | undefined {
  if (!value) {
    return undefined;
  }
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  return Number.isNaN(ms) ? undefined : Math.max(ms, 0);
}
