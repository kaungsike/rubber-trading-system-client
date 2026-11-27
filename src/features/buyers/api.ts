import { api } from "@/lib/api";

import type { BuyerStatement } from "./types";

export const buyerStatementsApi = {
  statement: (id: number | string, from?: string, to?: string) => {
    const params = new URLSearchParams();

    if (from) {
      params.set("from", from);
    }

    if (to) {
      params.set("to", to);
    }

    const query = params.toString();

    return api.get<BuyerStatement>(
      `/buyers/${id}/statement${query ? `?${query}` : ""}`,
    );
  },
};
