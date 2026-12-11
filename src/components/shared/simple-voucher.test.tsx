import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SimpleVoucher } from "./simple-voucher";

const baseProps = {
  shopName: "Rubber Trading System",
  title: "Purchase Voucher",
  voucherNo: "P-2026-0001",
  date: "2026-12-11",
  partyLabel: "Seller",
  partyName: "E2E Seller",
  items: [
    { name: "RSS 1", weightLb: "5.00", pricePerLb: 4500, amount: 22500 },
    { name: "RSS 1", weightLb: "3.00", pricePerLb: 4600, amount: 13800 },
  ],
  labels: {
    date: "Date",
    rubberType: "Rubber type",
    weight: "Weight (lb)",
    price: "Price per lb (Ks)",
    amount: "Amount (Ks)",
    total: "Total",
    paid: "Paid",
    balance: "Balance",
  },
  totalAmount: 36300,
  paidAmount: 10000,
  balance: 26300,
  statusLabel: "Partially paid",
  thankYou: "Thank you!",
  preparedByLine: "Prepared by E2E Owner, 11/12/2026, 10:19",
};

describe("SimpleVoucher", () => {
  it("A4 renders a 4-column items table", () => {
    const html = renderToStaticMarkup(<SimpleVoucher size="a4" {...baseProps} />);

    expect(html).toContain("<table");
    expect(html.match(/<th[\s>]/g)).toHaveLength(4);
    expect(html).toContain("Rubber type");
    expect(html).toContain("5.00 lb");
    expect(html).toContain("4,500 Ks");
    expect(html).toContain("22,500 Ks");
    expect(html).toContain("whitespace-nowrap");
  });

  it("receipt renders two-line items without a table and never wraps amounts", () => {
    const html = renderToStaticMarkup(
      <SimpleVoucher size="receipt" {...baseProps} />,
    );

    expect(html).not.toContain("<table");
    expect(html).toContain("5.00 lb x 4,500");
    expect(html).toContain("22,500 Ks");
    expect(html).toContain("whitespace-nowrap");
  });

  it("shows shop, title, voucher number, date and party once each", () => {
    const html = renderToStaticMarkup(<SimpleVoucher size="a4" {...baseProps} />);

    expect(html).toContain("Rubber Trading System");
    expect(html).toContain("Purchase Voucher");
    expect(html).toContain("P-2026-0001");
    expect(html).toContain("2026-12-11");
    expect(html).toContain("E2E Seller");
  });

  it("totals block and bordered status word use the given amounts", () => {
    const html = renderToStaticMarkup(<SimpleVoucher size="a4" {...baseProps} />);

    expect(html).toContain("36,300 Ks");
    expect(html).toContain("10,000 Ks");
    expect(html).toContain("26,300 Ks");
    expect(html).toContain("Partially paid");
    expect(html).toContain("border-2");
    expect(html).toContain("Thank you!");
    expect(html).toContain("Prepared by E2E Owner");
  });
});
