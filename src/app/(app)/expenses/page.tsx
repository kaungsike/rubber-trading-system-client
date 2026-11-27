"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { ExpenseList } from "@/features/expenses/components/expense-list";

function ExpensesContent() {
  const searchParams = useSearchParams();

  return <ExpenseList initialCreate={searchParams.get("new") === "1"} />;
}

export default function ExpensesPage() {
  return (
    <Suspense>
      <ExpensesContent />
    </Suspense>
  );
}
