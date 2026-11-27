import { request } from "@playwright/test";

import { API_URL, OWNER_CREDENTIALS } from "./support/api";

export default async function globalSetup() {
  const api = await request.newContext();

  try {
    const response = await api.post(`${API_URL}/auth/login`, {
      data: OWNER_CREDENTIALS,
    });

    if (!response.ok()) {
      throw new Error(
        `The API at ${API_URL} is not ready (${response.status()}). ` +
          "Start the API and seed it before running browser tests.",
      );
    }

    const payload = (await response.json()) as {
      success?: boolean;
      data?: { token?: string };
    };

    if (!payload.success || !payload.data?.token) {
      throw new Error("Unexpected login response from the API.");
    }
  } finally {
    await api.dispose();
  }
}
