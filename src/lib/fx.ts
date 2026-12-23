import { getConfigValue } from "@/lib/config/platformConfig";

// Seeded defaults (see migration 0014) — used only if platform_config's
// 'fx_rate' row is ever missing. Admin-editable via /admin/rates; every
// USD-priced product (intl top-up, eSIM, gift cards, dollar-account
// conversion) reads the live value through the functions below rather than
// a hardcoded constant.
export const DEFAULT_NGN_PER_USD = 1600;
export const DEFAULT_USD_NGN_SPREAD = 0.015;

export interface FxRateConfig {
  ngnPerUsd: number;
  usdNgnSpreadPct: number;
}

export async function getFxRateConfig(): Promise<FxRateConfig> {
  return getConfigValue<FxRateConfig>("fx_rate", {
    ngnPerUsd: DEFAULT_NGN_PER_USD,
    usdNgnSpreadPct: DEFAULT_USD_NGN_SPREAD,
  });
}

export async function usdMinorToNgnMinor(usdMinor: number): Promise<number> {
  const { ngnPerUsd } = await getFxRateConfig();
  return quoteMinor(usdMinor, ngnPerUsd);
}

// raviion's revenue on USD→NGN conversion is the FX spread: the user is credited
// naira at a rate slightly below mid-market, and raviion keeps the difference
// (realized as it holds the USD).
//
// NGN (kobo) a user receives for converting a given amount of USD (cents),
// after the spread. Floored so we never over-credit by a fraction of a kobo.
export async function usdMinorToNgnMinorUserRate(usdMinor: number): Promise<number> {
  const { ngnPerUsd, usdNgnSpreadPct } = await getFxRateConfig();
  return quoteMinor(usdMinor, ngnPerUsd, usdNgnSpreadPct);
}

// Parse the configured decimal once, then round only at the minor-unit boundary.
function decimal(value: number): [bigint,bigint] {
  if (!Number.isFinite(value) || value < 0) throw new Error("Invalid rate");
  const [mantissa, exponent] = String(value).split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  const scale = fraction.length - Number(exponent ?? 0);
  if (Math.abs(scale) > 18) throw new Error("Unsupported precision");
  return [BigInt(whole + fraction) * 10n ** BigInt(Math.max(-scale,0)), 10n ** BigInt(Math.max(scale,0))];
}

export function quoteMinor(amount: number, rate: number, spread?: number): number {
  if (!Number.isSafeInteger(amount) || amount < 0 || rate <= 0 || (spread ?? 0) >= 1) throw new Error("Invalid quote");
  const [r,d] = decimal(rate);
  const [s,t] = decimal(spread ?? 0);
  const denominator = d*t;
  const numerator = BigInt(amount)*r*(t-s);
  const result = Number((numerator + (spread === undefined ? denominator/2n : 0n))/denominator);
  if (!Number.isSafeInteger(result)) throw new Error("Quote exceeds safe range");
  return result;
}
