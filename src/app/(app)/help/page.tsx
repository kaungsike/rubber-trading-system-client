"use client";

import { useState } from "react";

import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";

import enMessages from "../../../../messages/en.json";
import myMessages from "../../../../messages/my.json";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Locale = "en" | "my";

type HelpMessages = {
  title: string;
  description: string;
  sections: Record<string, string>;
  guide: Record<
    string,
    { intro: string; steps: string[] }
  >;
  workedExample: { title: string; intro: string; steps: string[] };
  tooltip: Record<string, string>;
};

type AccordionItem = {
  id: string;
  label: string;
  intro: string;
  steps: string[];
};

function getMessages(locale: Locale): HelpMessages {
  return (locale === "my" ? myMessages : enMessages).help as HelpMessages;
}

export default function HelpPage() {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  // The <html lang> attribute is set by next-intl from the locale cookie.
  const locale = ((typeof window !== "undefined"
    ? document.documentElement.lang
    : "en") as Locale) || "en";

  const messages = getMessages(locale);

  const items: AccordionItem[] = [
    {
      id: "recordPurchase",
      label: messages.sections.recordPurchase,
      intro: messages.guide.recordPurchase.intro,
      steps: messages.guide.recordPurchase.steps,
    },
    {
      id: "recordSale",
      label: messages.sections.recordSale,
      intro: messages.guide.recordSale.intro,
      steps: messages.guide.recordSale.steps,
    },
    {
      id: "weightsAndProfit",
      label: messages.sections.weightsAndProfit,
      intro: messages.guide.weightsAndProfit.intro,
      steps: messages.guide.weightsAndProfit.steps,
    },
    {
      id: "reports",
      label: messages.sections.reports,
      intro: messages.guide.reports.intro,
      steps: messages.guide.reports.steps,
    },
    {
      id: "settings",
      label: messages.sections.settings,
      intro: messages.guide.settings.intro,
      steps: messages.guide.settings.steps,
    },
  ];

  const isOpen = (id: string) => openIds.has(id);
  const toggle = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title={<>
          <HelpCircle className="mr-2 size-5 shrink-0" aria-hidden="true" />
          {messages.title}
        </>}
        description={messages.description}
      />

      <Card>
        <CardContent className="space-y-3">
          {items.map((item) => {
            const expanded = isOpen(item.id);
            return (
              <Card key={item.id} className="border">
                <CardHeader
                  className="flex items-center justify-between gap-2 p-3 cursor-pointer select-none"
                  onClick={() => toggle(item.id)}
                >
                  <CardTitle className="text-sm font-medium">
                    {item.label}
                  </CardTitle>
                  {expanded ? (
                    <ChevronUp className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
                  )}
                </CardHeader>
                {expanded ? (
                  <CardContent className="p-3 space-y-2 text-sm leading-relaxed">
                    <p className="text-muted-foreground">{item.intro}</p>
                    {item.steps.length > 0 ? (
                      <>
                        <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">
                          Steps
                        </p>
                        <ol className="list-disc list-inside space-y-1 text-sm">
                          {item.steps.map((step, index) => (
                            <li key={index}>{step}</li>
                          ))}
                        </ol>
                      </>
                    ) : null}
                  </CardContent>
                ) : null}
              </Card>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{messages.workedExample.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-relaxed">{messages.workedExample.intro}</p>
          <ol className="list-decimal list-inside space-y-1 text-sm leading-relaxed">
            {messages.workedExample.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Field help</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed">
          <dl className="space-y-2">
            {([
              { key: "weightOut", label: "Weight out" },
              { key: "weightSold", label: "Weight sold" },
              { key: "shrinkage", label: "Shrinkage" },
              { key: "grossProfit", label: "Gross profit" },
              { key: "netProfit", label: "Net profit" },
            ] as { key: keyof HelpMessages["tooltip"]; label: string }[]).map(
              (field) => (
                <div key={field.key} className="flex flex-col gap-1">
                  <dt className="font-medium">{field.label}</dt>
                  <dd className="text-muted-foreground">
                    {messages.tooltip[field.key]}
                  </dd>
                </div>
              ),
            )}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
