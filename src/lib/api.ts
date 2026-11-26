"use client";

import axios, { AxiosError, type AxiosInstance } from "axios";
import { toast } from "sonner";

import { getLocaleFromCookie } from "@/i18n/config";
import { authStore } from "@/lib/auth-store";
import { translate } from "@/lib/translate";

export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  errors: unknown;
};

export class ApiError extends Error {
  status?: number;
  errors?: unknown;

  constructor(message: string, status?: number, errors?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

function isEnvelope(payload: unknown): payload is ApiEnvelope<unknown> {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "success" in payload &&
    typeof (payload as { success?: unknown }).success === "boolean" &&
    "data" in payload
  );
}

function getEnvelopeMessage(payload: unknown): string | undefined {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof (payload as { message?: unknown }).message === "string"
  ) {
    return (payload as { message: string }).message;
  }

  return undefined;
}

const baseURL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

const api: AxiosInstance = axios.create({
  baseURL,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = authStore.getState().token;

  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }

  config.headers.set("Accept-Language", getLocaleFromCookie());

  return config;
});

api.interceptors.response.use(
  (response) => {
    const payload: unknown = response.data;

    if (isEnvelope(payload)) {
      if (!payload.success) {
        const message =
          payload.message ||
          translate(getLocaleFromCookie(), "api.requestFailed");

        toast.error(message);

        return Promise.reject(
          new ApiError(message, response.status, payload.errors),
        );
      }

      response.data = payload.data;
    }

    return response;
  },
  (error: AxiosError<unknown>) => {
    const locale = getLocaleFromCookie();
    const status = error.response?.status;
    const payload = error.response?.data;
    const apiMessage = getEnvelopeMessage(payload);

    if (status === 401) {
      authStore.logout();

      toast.error(apiMessage || translate(locale, "api.sessionExpired"));

      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- interceptor runs outside React
        window.location.href = "/login";
      }

      return Promise.reject(
        new ApiError(
          apiMessage || translate(locale, "api.sessionExpired"),
          status,
          isEnvelope(payload) ? payload.errors : undefined,
        ),
      );
    }

    const message = apiMessage || translate(locale, "api.requestFailed");

    toast.error(message);

    return Promise.reject(
      new ApiError(
        message,
        status,
        isEnvelope(payload) ? payload.errors : undefined,
      ),
    );
  },
);

export { api };
export default api;
