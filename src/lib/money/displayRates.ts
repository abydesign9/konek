export const currencies = ["GBP","USD","EUR"] as const;
export type DisplayRates = Record<typeof currencies[number], [number, number]>;
export const configKey = "homepage_transfer_rates_v1";

// NGN per unit, then the fixed fee in minor units of the sending currency.
// Display only. Never use a browser-calculated amount to execute a transfer.
export function displayRates(value: unknown): DisplayRates | null {
  if (!value || typeof value !== "object") return null;
  const rows = value as Record<string, unknown>;
  const result = {} as DisplayRates;
  for (const code of currencies) {
    const pair = rows[code];
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    const [rate, fee] = pair;
    if (!Number.isFinite(rate) || rate <= 0 || rate > 100000 ||
        Math.round(rate * 100) / 100 !== rate ||
        !Number.isSafeInteger(fee) || fee < 0 || fee > 100000) return null;
    result[code] = [rate, fee];
  }
  return result;
}
