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

function getErrorCode(payload: unknown): string | undefined {
  const errors = isEnvelope(payload) ? payload.errors : payload;

  if (
    typeof errors === "object" &&
    errors !== null &&
    "error_code" in errors &&
    typeof (errors as { error_code?: unknown }).error_code === "string"
  ) {
    return (errors as { error_code: string }).error_code;
  }

  return undefined;
}

function firstMessage(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return firstMessage(value[0]);
  }

  return undefined;
}

/**
 * Return the first per-field validation message from an errors object so the
 * toast can show something more specific than the generic "The given data was
 * invalid." message. Per-field errors are still applied to form inputs by
 * `applyApiErrors`; this only improves the global toast text.
 */
function firstFieldMessage(payload: unknown): string | undefined {
  const errors = isEnvelope(payload) ? payload.errors : payload;

  if (!errors || typeof errors !== "object" || Array.isArray(errors)) {
    return undefined;
  }

  for (const [key, value] of Object.entries(errors as Record<string, unknown>)) {
    if (key === "error_code") {
      continue;
    }

    const message = firstMessage(value);

    if (message) {
      return message;
    }
  }

  return undefined;
}

function fallbackMessage(
  locale: string,
  status: number | undefined,
  code: string | undefined,
): string {
  switch (code) {
    case "forbidden":
      return translate(locale, "api.forbidden");
    case "not_found":
      return translate(locale, "api.notFound");
    case "validation_failed":
      return translate(locale, "api.validationFailed");
    case "rate_limited":
      return translate(locale, "api.rateLimited");
    case "server_error":
      return translate(locale, "api.serverError");
    default:
      break;
  }

  if (status === 403) {
    return translate(locale, "api.forbidden");
  }

  if (status === 404) {
    return translate(locale, "api.notFound");
  }

  if (status === 422) {
    return translate(locale, "api.validationFailed");
  }

  if (status === 429) {
    return translate(locale, "api.rateLimited");
  }

  if (status !== undefined && status >= 500) {
    return translate(locale, "api.serverError");
  }

  return translate(locale, "api.requestFailed");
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
          firstFieldMessage(payload) ||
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
    const fallback = error.response
      ? fallbackMessage(locale, status, getErrorCode(payload))
      : networkErrorMessage(locale, error);

    if (status === 401) {
      authStore.logout();

      // Always use the translated message for session expiry, even if the API
      // envelope carries an English error message.
      const message = translate(locale, "api.sessionExpired");

      // Persist the translated message so it survives the full-page redirect
      // to /login and can be shown there in the user's language.
      if (typeof window !== "undefined") {
        sessionStorage.setItem("rts.sessionExpired", message);

        if (window.location.pathname !== "/login") {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- interceptor runs outside React
          window.location.href = "/login";
        }
      }

      return Promise.reject(
        new ApiError(message, status, isEnvelope(payload) ? payload.errors : undefined),
      );
    }

    const message = firstFieldMessage(payload) || apiMessage || fallback;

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

function requestUrl(error: AxiosError<unknown>): string | undefined {
  const config = error.config;

  if (!config) {
    return undefined;
  }

  const path = config.url ?? "";
  const base = (config.baseURL ?? baseURL).replace(/\/+$/, "");

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  if (path === "") {
    return base;
  }

  return `${base}/${path.replace(/^\/+/, "")}`;
}

function networkErrorMessage(
  locale: string,
  error: AxiosError<unknown>,
): string {
  const fallback = translate(locale, "api.networkError");

  if (process.env.NODE_ENV !== "development") {
    return fallback;
  }

  const url = requestUrl(error);

  return url
    ? translate(locale, "api.networkErrorWithUrl").replace("{url}", url)
    : fallback;
}

export { api };
export default api;
