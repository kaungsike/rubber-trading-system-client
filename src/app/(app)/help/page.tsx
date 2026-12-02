"use client";

import { useMemo, useState } from "react";

import { ChevronDown, ChevronUp, HelpCircle, Search } from "lucide-react";

import enMessages from "../../../../messages/en.json";
import myMessages from "../../../../messages/my.json";

import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Locale = "en" | "my";

type HelpMessages = {
  title: string;
  description: string;
  searchPlaceholder: string;
  noResults: string;
  fieldHelpTitle: string;
  sections: Record<string, string>;
  guide: Record<string, { intro: string; steps: string[] }>;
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
  const [query, setQuery] = useState("");

  // The <html lang> attribute is set by next-intl from the locale cookie.
  const locale = ((typeof window !== "undefined"
    ? document.documentElement.lang
    : "en") as Locale) || "en";

  const messages = getMessages(locale);

  const items: AccordionItem[] = useMemo(
    () =>
      Object.keys(messages.sections).map((id) => ({
        id,
        label: messages.sections[id],
        intro: messages.guide[id].intro,
        steps: messages.guide[id].steps,
      })),
    [messages],
  );

  const visibleItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [item.label, item.intro, ...item.steps]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [items, query]);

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

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={messages.searchPlaceholder}
          aria-label={messages.searchPlaceholder}
          className="w-full rounded-md border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <Card data-testid="help-sections">
        <CardContent className="space-y-3">
          {visibleItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">{messages.noResults}</p>
          ) : null}
          {visibleItems.map((item) => {
            const expanded = isOpen(item.id);
            return (
              <Card key={item.id} data-testid={`help-section-${item.id}`} className="border">
                <CardHeader
                  className="flex items-center justify-between gap-2 p-3 cursor-pointer select-none"
                  onClick={() => toggle(item.id)}
                >
                  <CardTitle
                    role="heading"
                    aria-level={2}
                    className="text-sm font-medium"
                  >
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
                      <ol className="list-decimal list-inside space-y-1 text-sm">
                        {item.steps.map((step, index) => (
                          <li key={index}>{step}</li>
                        ))}
                      </ol>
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
          <CardTitle className="text-base">{messages.fieldHelpTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed">
          <ul className="list-disc list-inside space-y-1">
            {(
              [
                "weightOut",
                "weightSold",
                "shrinkage",
                "grossProfit",
                "netProfit",
              ] as (keyof HelpMessages["tooltip"])[]
            ).map((key) => (
              <li key={key} className="text-muted-foreground">
                {messages.tooltip[key]}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}