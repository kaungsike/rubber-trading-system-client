"use client";

import { useEffect, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";

import { useAuthReady } from "@/components/providers/auth-provider";
import { useAuth } from "@/lib/auth-store";

export function AuthGuard({ children }: { children: ReactNode }) {
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const { isReady } = useAuthReady();
  const { isAuthenticated, role } = useAuth();

  const isForbidden = role === "accountant" && pathname.startsWith("/settings");

  useEffect(() => {
    if (!isReady) {
      return;
    }

    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    if (isForbidden) {
      router.replace("/no-permission");
    }
  }, [isForbidden, isAuthenticated, isReady, pathname, router]);

  if (!isReady || !isAuthenticated || isForbidden) {
    return (
      <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
        {t("loading")}
      </div>
    );
  }

  return <>{children}</>;
}
