/**
 * Shared money and weight helpers.
 *
 * The rounding rule mirrors the API's integer implementation: weights are
 * stored as hundredths of a pound and line totals round half up to whole
 * kyats. Totals are the sum of already-rounded lines.
 */

const MONEY_SEPARATORS = /[,\s\u00a0]/g;
const WEIGHT_SEPARATORS = /[,\s\u00a0]/g;
const MAX_WEIGHT_HUNDREDTHS = 9_999_999_999;
const MAX_MONEY = Number.MAX_SAFE_INTEGER;

function cleanInput(value: string, separators: RegExp): string {
  return value.trim().replace(separators, "");
}

/** Parse a kyat input such as "1,250" into an integer. */
export function parseMoneyInput(value: string): number | null {
  const cleaned = cleanInput(value, MONEY_SEPARATORS).replace(/^Ks\s*/i, "").replace(/\s*Ks$/i, "");

  if (!/^\d+$/.test(cleaned)) {
    return null;
  }

  const amount = Number(cleaned);

  return Number.isSafeInteger(amount) && amount <= MAX_MONEY ? amount : null;
}

/** Parse a pound input such as "4.5" into a canonical two-decimal string. */
export function parseWeightInput(value: string): string | null {
  const cleaned = cleanInput(value, WEIGHT_SEPARATORS);
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(cleaned);

  if (!match) {
    return null;
  }

  const hundredths = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));

  if (hundredths <= 0 || hundredths > MAX_WEIGHT_HUNDREDTHS) {
    return null;
  }

  return `${Math.trunc(hundredths / 100)}.${String(hundredths % 100).padStart(2, "0")}`;
}

/** Convert a two-decimal weight string into integer hundredths of a pound. */
export function weightToHundredths(weight: string): number {
  const parsed = parseWeightInput(weight);

  if (parsed === null) {
    return 0;
  }

  const [whole, fraction] = parsed.split(".");

  return Number(whole) * 100 + Number(fraction);
}

/** Round weight_in_lb * price_per_lb half up to the nearest whole kyat. */
export function roundHalfUp(weight: string, pricePerLb: number): number {
  if (!Number.isSafeInteger(pricePerLb) || pricePerLb < 0) {
    return 0;
  }

  const hundredths = weightToHundredths(weight);
  const numerator = BigInt(hundredths) * BigInt(pricePerLb) + BigInt(50);

  return Number(numerator / BigInt(100));
}

/** Sum a list of line totals that have already been rounded. */
export function sumLineTotals(lines: readonly number[]): number {
  return lines.reduce((sum, amount) => sum + amount, 0);
}

/** Sum a list of two-decimal weight strings, returning a two-decimal string. */
export function sumWeights(weights: readonly string[]): string {
  const totalHundredths = weights.reduce(
    (sum, weight) => sum + weightToHundredths(weight),
    0,
  );

  return `${Math.trunc(totalHundredths / 100)}.${String(totalHundredths % 100).padStart(2, "0")}`;
}
