import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";

export type SummaryCardItem = {
  key: string;
  label: ReactNode;
  value: ReactNode;
};

type SummaryCardsProps = {
  items: SummaryCardItem[];
  className?: string;
};

export function SummaryCards({ items, className = "sm:grid-cols-3" }: SummaryCardsProps) {
  return (
    <div className={`grid gap-3 ${className}`}>
      {items.map((item) => (
        <Card key={item.key}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              {item.value}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function SummaryCard({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-medium tabular-nums">{children}</div>
    </div>
  );
}
