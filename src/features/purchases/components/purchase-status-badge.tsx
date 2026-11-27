"use client";

import { DocumentPaymentStatusBadge } from "@/components/shared/document-payment-status-badge";

import type { PurchaseStatus } from "../types";

export function PurchaseStatusBadge({ status }: { status: PurchaseStatus }) {
  return <DocumentPaymentStatusBadge status={status} />;
}
