import { api } from "@/lib/api";
import type {
  Buyer,
  BuyerSummary,
  CopyPricesInput,
  DailyPrice,
  DailyPriceCell,
  DailyPriceGrid,
  ListParams,
  Paginated,
  PartyInput,
  PriceHistoryParams,
  PriceInput,
  RubberType,
  RubberTypeInput,
  Seller,
  SellerSummary,
  Setting,
  SettingInput,
} from "@/lib/api-contracts";

type QueryValue = string | number | boolean | undefined;

function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "") {
      return;
    }

    search.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  });

  const query = search.toString();

  return query ? `?${query}` : "";
}

function partyQuery(params: ListParams): string {
  return toQuery({
    q: params.q,
    sort: params.sort,
    direction: params.direction,
    is_active: params.is_active,
    trashed: params.trashed,
    page: params.page,
    per_page: params.per_page,
  });
}

function partyApi<T extends Seller | Buyer>(resource: "sellers" | "buyers") {
  return {
    list: (params: ListParams) =>
      api.get<Paginated<T>>(`/${resource}${partyQuery(params)}`),
    show: (id: number | string) => api.get<T>(`/${resource}/${id}`),
    create: (input: PartyInput) => api.post<T>(`/${resource}`, input),
    update: (id: number | string, input: PartyInput) =>
      api.patch<T>(`/${resource}/${id}`, input),
    remove: (id: number | string) => api.delete<null>(`/${resource}/${id}`),
    restore: (id: number | string) =>
      api.post<T>(`/${resource}/${id}/restore`),
  };
}

export const settingsApi = {
  get: () => api.get<Setting>("/settings"),
  update: (input: SettingInput) => api.put<Setting>("/settings", input),
  uploadLogo: (file: File) => {
    const body = new FormData();
    body.append("logo", file);

    return api.post<Setting>("/settings/logo", body);
  },
  removeLogo: () => api.delete<Setting>("/settings/logo"),
};

export const sellersApi = partyApi<Seller>("sellers");
export const buyersApi = partyApi<Buyer>("buyers");

export const sellerApi = {
  ...sellersApi,
  summary: (id: number | string) =>
    api.get<SellerSummary>(`/sellers/${id}/summary`),
};

export const buyerApi = {
  ...buyersApi,
  summary: (id: number | string) =>
    api.get<BuyerSummary>(`/buyers/${id}/summary`),
};

export const rubberTypesApi = {
  list: (params: ListParams) =>
    api.get<Paginated<RubberType>>(
      `/rubber-types${partyQuery(params)}`,
    ),
  show: (id: number | string) => api.get<RubberType>(`/rubber-types/${id}`),
  create: (input: RubberTypeInput) =>
    api.post<RubberType>("/rubber-types", input),
  update: (id: number | string, input: RubberTypeInput) =>
    api.patch<RubberType>(`/rubber-types/${id}`, input),
  activate: (id: number | string) =>
    api.patch<RubberType>(`/rubber-types/${id}/activate`),
  deactivate: (id: number | string) =>
    api.patch<RubberType>(`/rubber-types/${id}/deactivate`),
  remove: (id: number | string) =>
    api.delete<null>(`/rubber-types/${id}`),
  restore: (id: number | string) =>
    api.post<RubberType>(`/rubber-types/${id}/restore`),
};

export const dailyPricesApi = {
  grid: (date: string) =>
    api.get<DailyPriceGrid>(`/daily-prices${toQuery({ date })}`),
  history: (params: PriceHistoryParams) =>
    api.get<Paginated<DailyPrice>>(
      `/daily-prices${toQuery({
        rubber_type_id: params.rubber_type_id,
        from: params.from,
        to: params.to,
        page: params.page,
        per_page: params.per_page,
      })}`,
    ),
  resolve: (rubberTypeId: number | string, date: string) =>
    api.get<{
      rubber_type_id: number | string;
      price_date: string;
      price_per_lb: number | null;
      note: string | null;
      found: boolean;
    }>(
      `/daily-prices/resolve${toQuery({
        rubber_type_id: rubberTypeId,
        date,
      })}`,
    ),
  latest: (date?: string) =>
    api.get<{
      as_of: string | null;
      items: Array<{
        rubber_type_id: number | string;
        code: string;
        name_en: string;
        name_my: string;
        price_date: string | null;
        price_per_lb: number | null;
        note: string | null;
      }>;
    }>(`/daily-prices/latest${toQuery({ date })}`),
  upsert: (date: string, prices: PriceInput[]) =>
    api.put<DailyPriceGrid>("/daily-prices", { date, prices }),
  copy: (input: CopyPricesInput) =>
    api.post<{
      from_date: string;
      to_date: string;
      copied: number;
      items: DailyPriceCell[];
    }>("/daily-prices/copy", input),
};
