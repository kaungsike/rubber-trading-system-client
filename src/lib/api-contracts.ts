export type UserRole = "owner" | "accountant";
export type AppLocale = "en" | "my";

export type ApiUser = {
  id: number | string;
  name: string;
  email: string;
  role: UserRole;
  locale: AppLocale;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at?: string | null;
};

export type LoginResponse = {
  token: string;
  user: ApiUser;
};

export type Meta = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type Paginated<T> = {
  items: T[];
  meta: Meta;
};

export type ListParams = {
  q?: string;
  sort?: string;
  direction?: "asc" | "desc";
  is_active?: boolean;
  trashed?: "with" | "only" | "true" | "1";
  page?: number;
  per_page?: number;
};

export type Setting = {
  id: number | string;
  shop_name: string;
  shop_name_my: string | null;
  logo_path: string | null;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  default_locale: AppLocale;
  created_at: string | null;
  updated_at: string | null;
};

export type SettingInput = {
  shop_name: string;
  shop_name_my?: string | null;
  address?: string | null;
  phone?: string | null;
  default_locale: AppLocale;
};

export type Seller = {
  id: number | string;
  name: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  is_active: boolean;
  created_by: number | null;
  updated_by: number | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type Buyer = {
  id: number | string;
  name: string;
  company_name: string | null;
  phone: string | null;
  address: string | null;
  note: string | null;
  is_active: boolean;
  created_by: number | null;
  updated_by: number | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type PartyInput = {
  name: string;
  company_name?: string | null;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  is_active?: boolean;
};

export type SellerSummary = {
  seller_id: number | string;
  total_bought: number;
  total_paid: number;
  outstanding_balance: number;
  voucher_count: number;
};

export type BuyerSummary = {
  buyer_id: number | string;
  total_sold: number;
  total_received: number;
  outstanding_balance: number;
  voucher_count: number;
};

export type RubberType = {
  id: number | string;
  code: string;
  name_en: string;
  name_my: string;
  is_active: boolean;
  sort_order: number;
  created_by: number | null;
  updated_by: number | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type RubberTypeInput = {
  code?: string;
  name_en: string;
  name_my: string;
  sort_order?: number;
  is_active?: boolean;
};

export type DailyPrice = {
  id: number | string;
  rubber_type_id: number | string;
  price_date: string;
  price_per_lb: number;
  note: string | null;
  created_by: number | null;
  updated_by: number | null;
  created_at: string | null;
  updated_at: string | null;
};

export type DailyPriceCell = {
  rubber_type_id: number | string;
  code: string;
  name_en: string;
  name_my: string;
  price_date: string;
  price_per_lb: number | null;
  note: string | null;
  daily_price_id: number | string | null;
};

export type DailyPriceGrid = {
  date: string;
  items: DailyPriceCell[];
};

export type PriceHistoryParams = {
  rubber_type_id?: number | string;
  from?: string;
  to?: string;
  page?: number;
  per_page?: number;
};

export type PriceInput = {
  rubber_type_id: number | string;
  price_per_lb: number | null;
  note?: string | null;
};

export type CopyPricesInput = {
  from_date: string;
  to_date: string;
};
