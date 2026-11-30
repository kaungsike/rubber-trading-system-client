import { request, type APIRequestContext } from "@playwright/test";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";

const E2E_OWNER_CREDENTIALS = {
  email: "e2e-owner@test.local",
  password: "e2e-owner-pass",
};

export default async function globalSetup() {
  const api = await request.newContext();

  try {
    // 1. Check API is reachable
    const health = await api.get(`${E2E_API_URL}/health`);
    if (!health.ok()) {
      throw new Error(
        `E2E API at ${E2E_API_URL} is not reachable (${health.status()}). ` +
          "Start the e2e API with: php artisan serve --env=e2e --port=8001",
      );
    }

    // 2. Login as e2e owner
    const loginResponse = await api.post(`${E2E_API_URL}/auth/login`, {
      data: E2E_OWNER_CREDENTIALS,
    });

    if (!loginResponse.ok()) {
      throw new Error(
        `E2E owner login failed (${loginResponse.status()}). ` +
          "Run: php artisan e2e:reset --env=e2e",
      );
    }

    const loginPayload = (await loginResponse.json()) as {
      success?: boolean;
      data?: { token?: string };
    };

    if (!loginPayload.success || !loginPayload.data?.token) {
      throw new Error("Unexpected login response from E2E API.");
    }

    const token = loginPayload.data.token;

    // 3. Verify the known purchase P-2026-0001 exists
    const purchasesResponse = await api.get(`${E2E_API_URL}/purchases`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Accept-Language": "en",
      },
    });

    if (!purchasesResponse.ok()) {
      throw new Error(
        `Failed to fetch purchases from E2E API (${purchasesResponse.status()}).`,
      );
    }

    const purchasesPayload = (await purchasesResponse.json()) as {
      success?: boolean;
      data?: { items?: Array<{ voucher_no: string }> };
    };

    const hasKnownPurchase = purchasesPayload.data?.items?.some(
      (p) => p.voucher_no === "P-2026-0001",
    );

    if (!hasKnownPurchase) {
      throw new Error(
        "Known purchase P-2026-0001 not found in E2E database. " +
          "Run: php artisan e2e:reset --env=e2e",
      );
    }

    // 4. Verify the known sale S-2026-0001 exists
    const salesResponse = await api.get(`${E2E_API_URL}/sales`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Accept-Language": "en",
      },
    });

    if (!salesResponse.ok()) {
      throw new Error(
        `Failed to fetch sales from E2E API (${salesResponse.status()}).`,
      );
    }

    const salesPayload = (await salesResponse.json()) as {
      success?: boolean;
      data?: { items?: Array<{ voucher_no: string }> };
    };

    const hasKnownSale = salesPayload.data?.items?.some(
      (s) => s.voucher_no === "S-2026-0001",
    );

    if (!hasKnownSale) {
      throw new Error(
        "Known sale S-2026-0001 not found in E2E database. " +
          "Run: php artisan e2e:reset --env=e2e",
      );
    }

    console.log("✓ E2E API is reachable and has the known dataset (P-2026-0001, S-2026-0001)");
  } finally {
    await api.dispose();
  }
}