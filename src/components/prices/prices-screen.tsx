"use client";

import { useSyncExternalStore, useState } from "react";
import { useTranslations } from "next-intl";

import { CopyPricesDialog } from "@/components/prices/copy-prices-dialog";
import { PriceGrid } from "@/components/prices/price-grid";
import { PriceHistory } from "@/components/prices/price-history";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const yangonDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Yangon",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function todayAsInputValue(): string {
  const parts = Object.fromEntries(
    yangonDateFormatter
      .formatToParts(new Date())
      .map(({ type, value }) => [type, value]),
  );

  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function PricesScreen() {
  const t = useTranslations("prices");
  const isClient = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyVersion, setCopyVersion] = useState(0);

  // Hydration-safe: server renders an empty value, the client adds today.
  const date = selectedDate ?? (isClient ? todayAsInputValue() : "");

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <Tabs defaultValue="grid" className="space-y-4">
        <TabsList>
          <TabsTrigger value="grid">{t("grid")}</TabsTrigger>
          <TabsTrigger value="history">{t("history")}</TabsTrigger>
        </TabsList>

        <TabsContent value="grid" className="space-y-4">
          <Card>
            <CardContent>
              <div className="max-w-xs space-y-2">
                <Label htmlFor="price-date">{t("date")}</Label>
                <Input
                  id="price-date"
                  type="date"
                  value={date}
                  onChange={(event) => setSelectedDate(event.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <PriceGrid
            key={`${date}-${copyVersion}`}
            date={date}
            onCopy={() => setCopyOpen(true)}
          />
        </TabsContent>

        <TabsContent value="history">
          <PriceHistory />
        </TabsContent>
      </Tabs>

      <CopyPricesDialog
        key={`${date}-${copyVersion}`}
        open={copyOpen}
        onOpenChange={setCopyOpen}
        toDate={date}
        onCopied={() => setCopyVersion((version) => version + 1)}
      />
    </div>
  );
}
