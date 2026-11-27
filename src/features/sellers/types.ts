export type SellerStatementEntry = {
  type: "purchase" | "payment";
  date: string;
  reference: string | null;
  purchase_id: number | string;
  payment_id: number | string | null;
  debit: number;
  credit: number;
  balance?: number;
  method?: string;
  method_label?: string;
  note?: string | null;
};

export type SellerStatement = {
  seller: {
    id: number | string;
    name: string;
    phone: string | null;
    address: string | null;
  };
  from: string | null;
  to: string | null;
  opening_balance: number;
  entries: SellerStatementEntry[];
  totals: {
    total_bought: number;
    total_paid: number;
    closing_balance: number;
  };
};
