export type PriceValidationMessages = {
  required: string;
  positive: string;
  number: string;
  warn30Percent: string;
};

export type PriceValidation = {
  error: string | null;
  warning: string | null;
  needsConfirmation: boolean;
};

/** Parse a price input such as "4,500" into a number, or null when empty/invalid. */
export function parsePriceInput(value: string): number | null {
  const cleaned = value.replace(/,/g, "").trim();
  if (cleaned === "" || cleaned === "-") return null;
  const num = Number(cleaned);
  return Number.isNaN(num) ? null : num;
}

/** A change of more than 30% from the previous price needs confirmation. */
export function priceNeedsConfirmation(
  value: number,
  previousPrice: number | null,
): boolean {
  if (!previousPrice) return false;
  return Math.abs(value - previousPrice) / previousPrice > 0.3;
}

export function validatePriceInput(
  value: string,
  previousPrice: number | null,
  messages: PriceValidationMessages,
  options?: { suppressWarning?: boolean },
): PriceValidation {
  const cleaned = value.replace(/,/g, "").trim();

  if (cleaned === "") {
    return { error: messages.required, warning: null, needsConfirmation: false };
  }

  const num = Number(cleaned);

  if (Number.isNaN(num)) {
    return { error: messages.number, warning: null, needsConfirmation: false };
  }

  if (num === 0) {
    return { error: messages.required, warning: null, needsConfirmation: false };
  }

  if (num < 0) {
    return { error: messages.positive, warning: null, needsConfirmation: false };
  }

  const needsConfirmation =
    !options?.suppressWarning && priceNeedsConfirmation(num, previousPrice);

  return {
    error: null,
    warning: needsConfirmation ? messages.warn30Percent : null,
    needsConfirmation,
  };
}

export type PriceRowLike = {
  currentPrice: number | null;
  previousPrice: number | null;
  inputValue: string;
  hasChanged: boolean;
  error: string | null;
  warning: string | null;
};

/**
 * "Same as yesterday": fill rows that have no price today with their
 * previous price. Rows that already have today's price are untouched.
 * Pure state transform only — saving is a separate, explicit step.
 */
export function applyPreviousPrices<T extends PriceRowLike>(
  rows: readonly T[],
  format: (value: number) => string,
): T[] {
  return rows.map((row) => {
    if (row.currentPrice === null && row.previousPrice !== null) {
      return {
        ...row,
        inputValue: format(row.previousPrice),
        hasChanged: true,
        error: null,
        warning: null,
      };
    }
    return row;
  });
}

/** The saved-success banner (with its Buy rubber / Home buttons) shows only after a successful save. */
export function shouldShowSavedBanner(
  saveStatus: "idle" | "success" | "error",
  lastSaved: boolean,
): boolean {
  return saveStatus === "success" && lastSaved;
}
