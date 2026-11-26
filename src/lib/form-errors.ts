import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/lib/api";

function firstMessage(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return firstMessage(value[0]);
  }

  return undefined;
}

function normaliseField(field: string): string {
  return field.replace(/^\w+\./, "").replace(/\.\d+\./, ".");
}

/**
 * Apply API validation errors to matching react-hook-form fields.
 * The response interceptor already shows a toast with the API message.
 */
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
): void {
  if (!(error instanceof ApiError) || error.status !== 422) {
    return;
  }

  const errors = error.errors;

  if (!errors || typeof errors !== "object" || Array.isArray(errors)) {
    return;
  }

  Object.entries(errors as Record<string, unknown>).forEach(([key, value]) => {
    if (key === "error_code") {
      return;
    }

    const message = firstMessage(value);

    if (!message) {
      return;
    }

    const field = fields.find(
      (candidate) =>
        candidate === key ||
        candidate === normaliseField(key) ||
        key.endsWith(`.${candidate}`),
    );

    if (field) {
      setError(field, { type: "api", message });
    }
  });
}
