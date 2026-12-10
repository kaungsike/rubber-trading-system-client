import { formatKyats, formatLb } from "@/lib/format";
import {
  parseMoneyInput,
  parseWeightInput,
  roundHalfUp,
  sumLineTotals,
  sumWeights,
} from "@/lib/money";

import type { CreatePurchaseInput, Purchase } from "./types";

export type BuyRubberTypeInfo = {
  id: string;
  code: string;
  nameEn: string;
  nameMy: string;
  pricePerLb: number | null;
  hasPriceToday: boolean;
};

export type BuyCard = {
  rubberTypeId: string;
  /** Raw weight input text; canonicalised with parseWeightInput when needed. */
  weight: string;
};

export type PaymentMode = "full" | "partial" | "none";

/** A type can be bought only when its latest price is priced for today. */
export function hasPriceToday(
  item:
    | { price_per_lb: number | null; price_date: string | null }
    | null
    | undefined,
  today: string,
): boolean {
  return (
    item?.price_per_lb !== null &&
    item?.price_per_lb !== undefined &&
    item.price_date === today
  );
}

export type PartialPaymentError = "invalid" | "notPositive" | "tooLarge";

export function sanitizeWeightInput(value: string): string {
  const cleaned = value.replace(/,/g, "");
  const dotIndex = cleaned.indexOf(".");
  const hasDot = dotIndex !== -1;
  const intPart = (hasDot ? cleaned.slice(0, dotIndex) : cleaned).replace(
    /\D/g,
    "",
  );
  const fracPart = hasDot
    ? cleaned.slice(dotIndex + 1).replace(/\D/g, "").slice(0, 2)
    : "";
  const intCapped = intPart.slice(0, 7);

  return hasDot ? `${intCapped}.${fracPart}` : intCapped;
}

export function isValidWeightInput(value: string): boolean {
  return parseWeightInput(value) !== null;
}

/** One card per rubber type: adding an existing type reuses its card. */
export function ensureBuyCard(
  cards: readonly BuyCard[],
  rubberTypeId: string,
): BuyCard[] {
  if (cards.some((card) => card.rubberTypeId === rubberTypeId)) {
    return [...cards];
  }
  return [...cards, { rubberTypeId, weight: "" }];
}

export function removeBuyCard(
  cards: readonly BuyCard[],
  rubberTypeId: string,
): BuyCard[] {
  return cards.filter((card) => card.rubberTypeId !== rubberTypeId);
}

export function withCardWeight(
  cards: readonly BuyCard[],
  rubberTypeId: string,
  weight: string,
): BuyCard[] {
  return cards.map((card) =>
    card.rubberTypeId === rubberTypeId ? { ...card, weight } : card,
  );
}

/** Line total in whole kyats via the shared half-up money helper. */
export function buyLineTotalKs(weight: string, pricePerLb: number): number {
  const canonical = parseWeightInput(weight);
  return canonical === null ? 0 : roundHalfUp(canonical, pricePerLb);
}

export type BuyTotals = {
  totalWeight: string;
  totalKs: number;
  lines: { rubberTypeId: string; weight: string; lineKs: number }[];
};

export function computeBuyTotals(
  cards: readonly BuyCard[],
  priceByTypeId: ReadonlyMap<string, number>,
): BuyTotals {
  const lines = cards.map((card) => {
    const canonical = parseWeightInput(card.weight);
    const price = priceByTypeId.get(card.rubberTypeId) ?? 0;
    return {
      rubberTypeId: card.rubberTypeId,
      weight: canonical ?? "0.00",
      lineKs: canonical === null ? 0 : roundHalfUp(canonical, price),
    };
  });

  return {
    totalWeight: sumWeights(lines.map((line) => line.weight)),
    totalKs: sumLineTotals(lines.map((line) => line.lineKs)),
    lines,
  };
}

/** Partial payment must be a whole-kyat amount, > 0 and < total. */
export function validatePartialPayment(
  input: string,
  totalKs: number,
): { paidKs: number | null; error: PartialPaymentError | null } {
  const amount = parseMoneyInput(input);

  if (amount === null) {
    return { paidKs: null, error: "invalid" };
  }
  if (amount <= 0) {
    return { paidKs: null, error: "notPositive" };
  }
  if (amount >= totalKs) {
    return { paidKs: null, error: "tooLarge" };
  }
  return { paidKs: amount, error: null };
}

/** Paid amount for a payment mode. Never exceeds the total. */
export function derivePaidKs(
  mode: PaymentMode,
  partialKs: number | null,
  totalKs: number,
): number {
  if (mode === "full") return totalKs;
  if (mode === "none") return 0;
  const paid = partialKs ?? 0;
  return Math.min(Math.max(paid, 0), totalKs);
}

export function remainingKs(totalKs: number, paidKs: number): number {
  return Math.max(totalKs - paidKs, 0);
}

export type BuyFormErrors = {
  seller: boolean;
  items: boolean;
  weightByTypeId: Record<string, boolean>;
  payment: boolean;
  date: boolean;
  valid: boolean;
};

export function validateBuyForm(state: {
  sellerId: number | null;
  cards: readonly BuyCard[];
  paymentMode: PaymentMode;
  partialInput: string;
  totalKs: number;
  date: string;
  today: string;
}): BuyFormErrors {
  const weightByTypeId: Record<string, boolean> = {};
  for (const card of state.cards) {
    weightByTypeId[card.rubberTypeId] = !isValidWeightInput(card.weight);
  }

  const paymentInvalid =
    state.paymentMode === "partial" &&
    validatePartialPayment(state.partialInput, state.totalKs).error !== null;

  const errors: BuyFormErrors = {
    seller: !state.sellerId,
    items: state.cards.length === 0,
    weightByTypeId,
    payment: paymentInvalid,
    date: !state.date || state.date > state.today,
    valid: false,
  };
  errors.valid =
    !errors.seller &&
    !errors.items &&
    !Object.values(weightByTypeId).some(Boolean) &&
    !errors.payment &&
    !errors.date;
  return errors;
}

export function buildPurchasePayload(state: {
  sellerId: number;
  date: string;
  note: string;
  cards: readonly BuyCard[];
  priceByTypeId: ReadonlyMap<string, number>;
  paymentMode: PaymentMode;
  partialInput: string;
  totalKs: number;
}): CreatePurchaseInput {
  const partial =
    state.paymentMode === "partial"
      ? validatePartialPayment(state.partialInput, state.totalKs).paidKs
      : null;
  const paidKs = derivePaidKs(state.paymentMode, partial, state.totalKs);

  const body: CreatePurchaseInput = {
    seller_id: state.sellerId,
    purchase_date: state.date,
    note: state.note.trim() || null,
    items: state.cards.map((card) => ({
      rubber_type_id: Number(card.rubberTypeId),
      weight_in_lb: parseWeightInput(card.weight) ?? card.weight,
      price_per_lb: state.priceByTypeId.get(card.rubberTypeId) ?? 0,
    })),
  };

  if (paidKs > 0) {
    body.initial_payment = {
      payment_date: state.date,
      amount: paidKs,
      method: "cash",
      reference: null,
      note: null,
    };
  }

  return body;
}

export function formatConfirmationValues(state: {
  sellerName: string;
  totalWeight: string;
  totalKs: number;
  paidKs: number;
}): { seller: string; weight: string; total: string; paid: string; remaining: string } {
  return {
    seller: state.sellerName,
    weight: formatLb(state.totalWeight),
    total: formatKyats(state.totalKs),
    paid: formatKyats(state.paidKs),
    remaining: formatKyats(remainingKs(state.totalKs, state.paidKs)),
  };
}

export type BuyApiErrorMessages = {
  seller: string;
  items: string;
  weight: string;
  payment: string;
  date: string;
  note: string;
};

export type BuyApiErrorMapping = {
  seller?: string;
  items?: string;
  weightByTypeId: Record<string, boolean>;
  payment?: string;
  date?: string;
  note?: string;
  generic: boolean;
};

function firstErrorMessage(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return firstErrorMessage(value[0]);
  return undefined;
}

function fieldErrorsOf(error: unknown): Record<string, string> {
  if (!error || typeof error !== "object") return {};
  const candidate = error as { status?: unknown; errors?: unknown };
  if (candidate.status !== 422) return {};
  if (!candidate.errors || typeof candidate.errors !== "object" || Array.isArray(candidate.errors)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(
    candidate.errors as Record<string, unknown>,
  )) {
    if (key === "error_code") continue;
    if (firstErrorMessage(value)) result[key] = firstErrorMessage(value)!;
  }
  return result;
}

/**
 * Map API 422 errors to plain localized field messages (never the raw API
 * text). Unknown failures map to `generic` so the caller can show the
 * "could not save, try again" message with a Retry action.
 */
export function mapBuyApiError(
  error: unknown,
  messages: BuyApiErrorMessages,
  cards: readonly BuyCard[] = [],
): BuyApiErrorMapping {
  const fields = fieldErrorsOf(error);
  const mapping: BuyApiErrorMapping = { weightByTypeId: {}, generic: false };

  for (const key of Object.keys(fields)) {
    if (key === "seller_id" || key === "seller") {
      mapping.seller = messages.seller;
    } else if (key === "purchase_date" || key === "purchase date") {
      mapping.date = messages.date;
    } else if (key === "note") {
      mapping.note = messages.note;
    } else if (
      key === "initial_payment.amount" ||
      key === "amount" ||
      key === "payment_date" ||
      key === "initial_payment"
    ) {
      mapping.payment = messages.payment;
    } else if (/^items\.(\d+)\.(weight_in_lb|weight)$/.test(key)) {
      const index = Number(/^items\.(\d+)\./.exec(key)?.[1]);
      const card = cards[index];
      if (card) mapping.weightByTypeId[card.rubberTypeId] = true;
      else mapping.items = messages.items;
    } else if (/^items\./.test(key) || key === "items") {
      mapping.items = messages.items;
    } else {
      mapping.generic = true;
    }
  }

  const code =
    error && typeof error === "object"
      ? ((error as { errors?: { error_code?: unknown } }).errors?.error_code as
          string | undefined)
      : undefined;
  if (code === "overpayment") {
    mapping.payment = messages.payment;
    mapping.generic = false;
  }

  if (
    Object.keys(mapping.weightByTypeId).length === 0 &&
    !mapping.seller &&
    !mapping.items &&
    !mapping.payment &&
    !mapping.date &&
    !mapping.note &&
    !mapping.generic
  ) {
    mapping.generic = true;
  }

  return mapping;
}

/** Unique seller ids in first-seen order (most recent purchases first). */
export function recentSellerIds(
  purchases: readonly { seller_id: number | string }[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const purchase of purchases) {
    const id = String(purchase.seller_id);
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function sortByNameAZ<T extends { name: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}

export function successAmounts(purchase: Purchase): {
  totalKs: number;
  paidKs: number;
  remainingKs: number;
} {
  return {
    totalKs: purchase.total_amount,
    paidKs: purchase.paid_amount,
    remainingKs: purchase.balance,
  };
}
