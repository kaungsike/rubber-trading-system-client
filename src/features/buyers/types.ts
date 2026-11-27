export type BuyerStatementEntry = {
  type: "sale" | "payment";
  date: string;
  reference: string | null;
  sale_id: number | string | null;
  payment_id: number | string | null;
  debit: number;
  credit: number;
  balance?: number;
  method?: string;
  method_label?: string;
  note?: string | null;
};

export type BuyerStatement = {
  buyer: {
    id: number | string;
    name: string;
    company_name: string | null;
    phone: string | null;
    address: string | null;
  };
  from: string | null;
  to: string | null;
  opening_balance: number;
  entries: BuyerStatementEntry[];
  totals: {
    total_sold: number;
    total_received: number;
    closing_balance: number;
  };
};
