import {
  BarChart3,
  HelpCircle,
  LayoutDashboard,
  Package,
  Layers,
  ReceiptText,
  Settings,
  ShoppingCart,
  Tags,
  TrendingUp,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { Role } from "@/lib/auth-store";

export type NavKey =
  | "dashboard"
  | "purchases"
  | "stock"
  | "sales"
  | "sellers"
  | "buyers"
  | "rubberTypes"
  | "prices"
  | "expenses"
  | "reports"
  | "settings"
  | "help";

export type NavItem = {
  key: NavKey;
  href: string;
  icon: LucideIcon;
  roles?: Role[];
};

export const navigation: NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "purchases", href: "/purchases", icon: ShoppingCart },
  { key: "stock", href: "/stock", icon: Package },
  { key: "sales", href: "/sales", icon: TrendingUp },
  { key: "sellers", href: "/sellers", icon: UserRound },
  { key: "buyers", href: "/buyers", icon: Users },
  { key: "rubberTypes", href: "/rubber-types", icon: Layers },
  { key: "prices", href: "/prices", icon: Tags },
  { key: "expenses", href: "/expenses", icon: ReceiptText },
  { key: "reports", href: "/reports", icon: BarChart3 },
  {
    key: "settings",
    href: "/settings",
    icon: Settings,
    roles: ["owner"],
  },
  {
    key: "help",
    href: "/help",
    icon: HelpCircle,
  },
];

export function navigationForRole(role: Role): NavItem[] {
  return navigation.filter(
    (item) => !item.roles || item.roles.includes(role),
  );
}
