import type { APIRequestContext } from "@playwright/test";

export const API_URL =
  process.env.E2E_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://127.0.0.1:8000/api/v1";

export const OWNER_CREDENTIALS = {
  email: "admin@gmail.com",
  password: "asdffdsa",
};

export const ACCOUNTANT_CREDENTIALS = {
  email: "accountant@example.com",
  password: "password",
};

type Envelope<T> = {
  success: boolean;
  message?: string;
  data: T;
  errors?: unknown;
};

export type SessionUser = {
  id: number | string;
  name: string;
  email: string;
  role: "owner" | "accountant";
  locale: "en" | "my";
};

export type Session = {
  token: string;
  user: SessionUser;
};

export type PartyRecord = {
  id: number | string;
  name: string;
  company_name?: string | null;
};

export type RubberTypeRecord = {
  id: number | string;
  code: string;
  name_en: string;
  name_my: string | null;
};

export type PurchaseRecord = {
  id: number | string;
  voucher_no: string;
  purchase_date: string;
  total_amount: number;
};

export type StockLot = {
  id: number | string;
  voucher_no: string | null;
  purchase_date: string | null;
  remaining_lb: string | number;
  price_per_lb: number;
  rubber_type?: RubberTypeRecord | null;
};

export type SaleRecord = {
  id: number | string;
  voucher_no: string;
  sale_date: string;
  total_revenue: number;
  total_cost: number;
  paid_amount: number;
  balance: number;
  status: string;
  items?: Array<{
    id?: number | string;
    purchase_item_id: number | string;
    weight_out_lb: string;
    weight_sold_lb: string;
    shrinkage_lb: string;
  }>;
};

export type Paginated<T> = {
  items: T[];
  meta: { current_page: number; per_page: number; total: number };
};

export type Fixture = {
  suffix: string;
  rubberType: RubberTypeRecord;
  seller: PartyRecord;
  buyer: PartyRecord;
  purchase: PurchaseRecord;
  purchaseDate: string;
  lot: StockLot;
  lots: StockLot[];
};

export async function login(
  api: APIRequestContext,
  credentials: { email: string; password: string },
): Promise<Session> {
  const response = await api.post(`${API_URL}/auth/login`, {
    data: credentials,
  });

  if (!response.ok()) {
    throw new Error(
      `Login failed for ${credentials.email}: ${response.status()}`,
    );
  }

  const payload = (await response.json()) as Envelope<Session>;

  return payload.data;
}

export async function apiCall<T>(
  api: APIRequestContext,
  session: Session,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  data?: unknown,
): Promise<T> {
  const response = await api.fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${session.token}`,
      "Accept-Language": "en",
    },
    ...(data === undefined ? {} : { data }),
  });
  const text = await response.text();
  let payload: Envelope<T> | undefined;

  if (text) {
    try {
      payload = JSON.parse(text) as Envelope<T>;
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok() || payload?.success === false) {
    const errors = payload?.errors as { error_code?: string } | undefined;

    throw new Error(
      `API ${method} ${path} failed (${response.status()}): ` +
        `${errors?.error_code ?? payload?.message ?? text}`,
    );
  }

  if (!payload) {
    throw new Error(`API ${method} ${path} returned an empty response.`);
  }

  return payload.data;
}

export function yangonDate(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(Date.now() + offsetDays * 86_400_000);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export async function seedFixture(
  api: APIRequestContext,
  session: Session,
  options: {
    weight?: string;
    price?: number;
    purchaseDate?: string;
    itemCount?: number;
  } = {},
): Promise<Fixture> {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const rubberType = await apiCall<RubberTypeRecord>(
    api,
    session,
    "POST",
    "/rubber-types",
    {
      code: `E2E${suffix.slice(-10)}`,
      name_en: `RSS1 ${suffix}`,
      name_my: `RSS1 ${suffix}`,
      sort_order: 0,
    },
  );
  // The purchase form disables rubber types with no price today (Stage 2
  // guard), so give the fixture type today's price or UI tests cannot
  // select it.
  await apiCall(api, session, "PUT", "/daily-prices", {
    date: yangonDate(),
    prices: [
      {
        rubber_type_id: rubberType.id,
        price_per_lb: options.price ?? 4500,
      },
    ],
  });
  const seller = await apiCall<PartyRecord>(api, session, "POST", "/sellers", {
    name: `E2E Seller ${suffix}`,
    company_name: `Seller Co ${suffix}`,
    phone: "0910000001",
  });
  const buyer = await apiCall<PartyRecord>(api, session, "POST", "/buyers", {
    name: `E2E Buyer ${suffix}`,
    company_name: `Buyer Co ${suffix}`,
    phone: "0910000002",
    address: "Yangon",
  });
  const purchaseDate = options.purchaseDate ?? yangonDate();
  const purchase = await apiCall<PurchaseRecord>(
    api,
    session,
    "POST",
    "/purchases",
    {
      seller_id: seller.id,
      purchase_date: purchaseDate,
      note: `E2E fixture ${suffix}`,
      items: Array.from({ length: options.itemCount ?? 1 }, (_, i) => ({
        rubber_type_id: rubberType.id,
        weight_in_lb: options.weight ?? "5.00",
        price_per_lb: options.price ?? 4500 + i * 100,
      })),
    },
  );
  const stock = await apiCall<Paginated<StockLot>>(
    api,
    session,
    "GET",
    `/stock/lots?q=${encodeURIComponent(purchase.voucher_no)}&per_page=100`,
  );
  const lots =
    stock.items.filter((item) => item.voucher_no === purchase.voucher_no);
  const lot = lots[0] ?? stock.items[0];

  if (!lot) {
    throw new Error(`No stock lot found for ${purchase.voucher_no}.`);
  }

  return {
    suffix,
    rubberType,
    seller,
    buyer,
    purchase,
    purchaseDate,
    lot,
    lots,
  };
}

export async function createSale(
  api: APIRequestContext,
  session: Session,
  fixture: Fixture,
  options: {
    weightOut?: string;
    weightSold?: string;
    sellPrice?: number;
    note?: string;
    costs?: Array<{
      expense_date: string;
      category: string;
      amount: number;
      note?: string | null;
    }>;
    initialPayment?: {
      amount: number;
      method?: string;
      reference?: string | null;
    };
  } = {},
): Promise<SaleRecord> {
  return apiCall<SaleRecord>(api, session, "POST", "/sales", {
    buyer_id: fixture.buyer.id,
    sale_date: fixture.purchaseDate,
    mode: "manual",
    note: options.note ?? `E2E sale ${fixture.suffix}`,
    lines: [
      {
        purchase_item_id: fixture.lot.id,
        weight_out_lb: options.weightOut ?? "5.00",
        weight_sold_lb: options.weightSold ?? "4.50",
        sell_price_per_lb: options.sellPrice ?? 5000,
      },
    ],
    ...(options.costs ? { costs: options.costs } : {}),
    ...(options.initialPayment
      ? {
          initial_payment: {
            payment_date: fixture.purchaseDate,
            method: "cash",
            reference: null,
            note: null,
            ...options.initialPayment,
          },
        }
      : {}),
  });
}

export async function lotRemaining(
  api: APIRequestContext,
  session: Session,
  fixture: Fixture,
): Promise<number> {
  const lot = await apiCall<StockLot>(
    api,
    session,
    "GET",
    `/stock/lots/${fixture.lot.id}`,
  );

  return Number(lot.remaining_lb);
}
