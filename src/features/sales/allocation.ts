import { weightToHundredths } from "@/lib/money";

import type { SalePreview } from "./types";

/** Editable sale line, matching the SaleFormValues["lines"] shape exactly. */
export type SaleLineDraft = {
  purchaseItemId: number;
  rubberTypeId: number;
  lotVoucherNo?: string;
  purchaseDate?: string;
  costPricePerLb: number;
  remainingLb: string;
  weightOutLb: string;
  weightSoldLb: string;
  sellPricePerLb: string;
};

function matchesRubberType(
  line: SaleLineDraft,
  rubberTypeId: number | string | null | undefined,
): boolean {
  if (rubberTypeId === null || rubberTypeId === undefined) {
    return false;
  }

  if (line.rubberTypeId === null || line.rubberTypeId === undefined) {
    return false;
  }

  return String(line.rubberTypeId) === String(rubberTypeId);
}

/** Sold weight must be positive and no greater than the taken-out weight. */
export function isWeightSoldValid(
  weightOutLb: string,
  weightSoldLb: string,
): boolean {
  const weightOut = weightToHundredths(weightOutLb);
  const weightSold = weightToHundredths(weightSoldLb);

  return weightOut > 0 && weightSold > 0 && weightSold <= weightOut;
}

/** Apply one price to every line of a rubber type without mutating inputs. */
export function setPriceForRubberType<T extends SaleLineDraft>(
  lines: readonly T[],
  rubberTypeId: number | string | null | undefined,
  pricePerLb: number | string,
): T[] {
  const price = String(pricePerLb);

  return lines.map((line) =>
    matchesRubberType(line, rubberTypeId)
      ? { ...line, sellPricePerLb: price }
      : line,
  );
}

/** True when every matching line shares one price (false when none match). */
export function hasSamePriceForRubberType<T extends SaleLineDraft>(
  lines: readonly T[],
  rubberTypeId: number | string | null | undefined,
): boolean {
  const matching = lines.filter((line) =>
    matchesRubberType(line, rubberTypeId),
  );

  if (matching.length === 0) {
    return false;
  }

  const price = String(matching[0].sellPricePerLb);

  return matching.every((line) => String(line.sellPricePerLb) === price);
}

/** Convert an API preview response into editable draft lines. */
export function linesFromPreview(preview: SalePreview): SaleLineDraft[] {
  return preview.lines.map((line) => ({
    purchaseItemId: Number(line.purchase_item_id),
    rubberTypeId: Number(line.rubber_type_id),
    lotVoucherNo: line.lot?.voucher_no ?? "",
    purchaseDate: line.lot?.purchase_date ?? "",
    costPricePerLb: line.lot?.price_per_lb ?? 0,
    remainingLb: line.lot?.remaining_lb ?? "0.00",
    weightOutLb: line.weight_out_lb,
    weightSoldLb: line.weight_sold_lb,
    sellPricePerLb: String(line.sell_price_per_lb),
  }));
}
