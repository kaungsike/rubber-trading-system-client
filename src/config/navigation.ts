import {
  Home,
  ShoppingCart,
  Tags,
  MoreHorizontal,
  Package,
  TrendingUp,
  ReceiptText,
  BarChart3,
  Users,
  UserRound,
  Settings,
  HelpCircle,
  Globe,
  LogOut,
  HandCoins,
  type LucideIcon,
} from "lucide-react";

import type { Role } from "@/lib/auth-store";

export type MainNavKey = "home" | "buy" | "prices" | "pay" | "more";

export type MoreNavKey =
  | "sales"
  | "stock"
  | "paySellers"
  | "balances"
  | "expenses"
  | "reports"
  | "sellers"
  | "buyers"
  | "staff"
  | "settings"
  | "help"
  | "language"
  | "logout";

export type NavItem = {
  key: string;
  href: string;
  icon: LucideIcon;
  label: string;
  roles?: Role[];
};

export const mainNavigation: NavItem[] = [
  { key: "home", href: "/", icon: Home, label: "home" },
  { key: "buy", href: "/purchases/new", icon: ShoppingCart, label: "buy" },
  { key: "prices", href: "/prices", icon: Tags, label: "pricesNav" },
  { key: "pay", href: "/pay-sellers", icon: HandCoins, label: "pay" },
  { key: "more", href: "/more", icon: MoreHorizontal, label: "more" },
];

export const moreNavigation: Record<string, NavItem[]> = {
  selling: [
    { key: "sales", href: "/sales", icon: TrendingUp, label: "items.sales" },
  ],
  stock: [
    { key: "stock", href: "/stock", icon: Package, label: "items.stock" },
  ],
  owedReceived: [
    { key: "paySellers", href: "/pay-sellers", icon: HandCoins, label: "items.paySellers" },
    { key: "balances", href: "/reports?tab=balances", icon: ReceiptText, label: "items.balances" },
  ],
  expenses: [
    { key: "expenses", href: "/expenses", icon: ReceiptText, label: "items.expenses" },
  ],
  reports: [
    { key: "reports", href: "/reports", icon: BarChart3, label: "items.reports" },
  ],
  parties: [
    { key: "sellers", href: "/sellers", icon: UserRound, label: "items.sellers" },
    { key: "buyers", href: "/buyers", icon: Users, label: "items.buyers" },
  ],
  staff: [
    { key: "staff", href: "/reports?tab=staff", icon: Users, label: "items.staff" },
  ],
  settings: [
    { key: "settings", href: "/settings", icon: Settings, label: "items.settings", roles: ["owner"] },
  ],
  help: [
    { key: "help", href: "/help", icon: HelpCircle, label: "items.help" },
  ],
  account: [
    { key: "language", href: "#language", icon: Globe, label: "items.language" },
    { key: "logout", href: "#logout", icon: LogOut, label: "items.logout" },
  ],
};

export const moreSections = [
  { key: "selling", label: "sections.selling" },
  { key: "stock", label: "sections.stock" },
  { key: "owedReceived", label: "sections.owedReceived" },
  { key: "expenses", label: "sections.expenses" },
  { key: "reports", label: "sections.reports" },
  { key: "parties", label: "sections.parties" },
  { key: "staff", label: "sections.staff" },
  { key: "settings", label: "sections.settings" },
  { key: "help", label: "sections.help" },
  { key: "account", label: "sections.account" },
] as const;

export function filterNavigationForRole(items: NavItem[], role: Role): NavItem[] {
  return items.filter((item) => !item.roles || item.roles.includes(role));
}