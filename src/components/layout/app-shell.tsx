"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");

  return (
    <TooltipProvider>
      <div className="flex min-h-svh bg-background">
        <aside
          data-app-chrome
          className="sticky top-0 hidden h-svh shrink-0 lg:block"
        >
          <AppSidebar />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          />
          <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>

        <Sheet
          open={isMobileMenuOpen}
          onOpenChange={setIsMobileMenuOpen}
        >
          <SheetContent
            side="left"
            className="w-72 gap-0 p-0 sm:max-w-xs"
            closeLabel={tCommon("close")}
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{tNav("menu")}</SheetTitle>
            </SheetHeader>
            <AppSidebar
              mobile
              onNavigate={() => setIsMobileMenuOpen(false)}
            />
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}
