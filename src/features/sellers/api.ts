import { api } from "@/lib/api";

import type { SellerStatement } from "./types";

export const sellerStatementsApi = {
  statement: (id: number | string, from?: string, to?: string) => {
    const params = new URLSearchParams();

    if (from) {
      params.set("from", from);
    }

    if (to) {
      params.set("to", to);
    }

    const query = params.toString();

    return api.get<SellerStatement>(
      `/sellers/${id}/statement${query ? `?${query}` : ""}`,
    );
  },
};
