import { formatKyats, formatLb } from "@/lib/format";

export type SimpleVoucherItem = {
  name: string;
  weightLb: string;
  pricePerLb: number;
  amount: number;
};

export type SimpleVoucherLabels = {
  date: string;
  rubberType: string;
  weight: string;
  price: string;
  amount: string;
  total: string;
  paid: string;
  balance: string;
};

type SimpleVoucherProps = {
  size: "a4" | "receipt";
  shopName: string;
  title: string;
  voucherNo: string;
  date: string;
  partyLabel: string;
  partyName: string;
  items: SimpleVoucherItem[];
  labels: SimpleVoucherLabels;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  statusLabel: string;
  thankYou: string;
  preparedByLine: string;
};

function plainNumber(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function SimpleVoucher({
  size,
  shopName,
  title,
  voucherNo,
  date,
  partyLabel,
  partyName,
  items,
  labels,
  totalAmount,
  paidAmount,
  balance,
  statusLabel,
  thankYou,
  preparedByLine,
}: SimpleVoucherProps) {
  return (
    <>
      <header className="border-b-2 border-black pb-2">
        <p className="voucher-shop-name text-2xl font-bold leading-tight">
          {shopName}
        </p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <h1 className="voucher-doc-title whitespace-nowrap text-lg font-bold uppercase">
            {title}
          </h1>
          <p className="whitespace-nowrap font-semibold tabular-nums">
            {voucherNo}
          </p>
        </div>
      </header>

      <div className="space-y-0.5 py-2">
        <p>
          <span className="text-black/60">{labels.date}: </span>
          <span className="font-medium tabular-nums">{date}</span>
        </p>
        <p className="break-words">
          <span className="text-black/60">{partyLabel}: </span>
          <span className="font-medium">{partyName}</span>
        </p>
      </div>

      {size === "a4" ? (
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-y-2 border-black">
              <th className="py-1">{labels.rubberType}</th>
              <th className="py-1 text-right">{labels.weight}</th>
              <th className="py-1 text-right">{labels.price}</th>
              <th className="py-1 text-right">{labels.amount}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.name}-${index}`} className="border-b border-dashed">
                <td className="py-1">{item.name}</td>
                <td className="whitespace-nowrap py-1 text-right tabular-nums">
                  {formatLb(item.weightLb)}
                </td>
                <td className="whitespace-nowrap py-1 text-right tabular-nums">
                  {formatKyats(item.pricePerLb)}
                </td>
                <td className="whitespace-nowrap py-1 text-right font-medium tabular-nums">
                  {formatKyats(item.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div>
          {items.map((item, index) => (
            <div
              key={`${item.name}-${index}`}
              className="border-b border-dashed py-1.5"
              style={{ breakInside: "avoid" }}
            >
              <p className="voucher-item-name break-words font-medium">
                {item.name}
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <span className="whitespace-nowrap tabular-nums">
                  {formatLb(item.weightLb)} x {plainNumber(item.pricePerLb)}
                </span>
                <span className="voucher-line-amount whitespace-nowrap font-medium tabular-nums">
                  {formatKyats(item.amount)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div
        className="ml-auto mt-3 w-full max-w-xs space-y-1"
        style={{ breakInside: "avoid" }}
      >
        <div className="flex items-baseline justify-between gap-3 border-t-2 border-black pt-1">
          <span className="text-base font-bold">{labels.total}</span>
          <span className="voucher-total-value whitespace-nowrap text-base font-bold tabular-nums">
            {formatKyats(totalAmount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span>{labels.paid}</span>
          <span className="whitespace-nowrap tabular-nums">
            {formatKyats(paidAmount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span>{labels.balance}</span>
          <span className="whitespace-nowrap font-medium tabular-nums">
            {formatKyats(balance)}
          </span>
        </div>
      </div>

      <p
        className="voucher-status mt-3 border-2 border-black px-3 py-1.5 text-center font-bold"
        style={{ breakInside: "avoid" }}
      >
        {statusLabel}
      </p>

      <p className="voucher-thanks mt-3 text-center font-medium" style={{ breakInside: "avoid" }}>
        {thankYou}
      </p>
      <p
        className="mt-1 text-center text-[10px] text-black/60"
        style={{ breakInside: "avoid" }}
      >
        {preparedByLine}
      </p>
    </>
  );
}
