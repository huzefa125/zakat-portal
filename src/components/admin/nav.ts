import {
  Banknote,
  Building2,
  FileText,
  HandCoins,
  History,
  Megaphone,
  Tags,
  LayoutDashboard,
  Percent,
  KeyRound,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/modules/admin/permissions";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** What an admin needs to see the link: a permission, or super admin. */
  need?: Permission | "super";
};

export const navItems: NavItem[] = [
  { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
  {
    title: "Donations",
    href: "/admin/donations",
    icon: HandCoins,
    need: "donations.view",
  },
  {
    title: "Payouts",
    href: "/admin/payouts",
    icon: Banknote,
    need: "payouts.view",
  },
  {
    title: "Fees and fixed gifts",
    href: "/admin/settings",
    icon: Percent,
    need: "donations.view",
  },
  {
    title: "Campaigns",
    href: "/admin/campaigns",
    icon: Megaphone,
    need: "campaigns.view",
  },
  {
    title: "Campaign types",
    href: "/admin/campaign-types",
    icon: Tags,
    need: "campaigns.view",
  },
  {
    title: "Organizations",
    href: "/admin/organizations",
    icon: Building2,
    need: "organizations.view",
  },
  { title: "Users", href: "/admin/users", icon: Users, need: "users.view" },
  { title: "Roles", href: "/admin/roles", icon: KeyRound, need: "super" },
  {
    title: "Login log",
    href: "/admin/logins",
    icon: ShieldCheck,
    need: "logins.view",
  },
  { title: "Audit log", href: "/admin/audit", icon: History, need: "super" },
];

/** The organization portal's links. */
export const orgNavItems: NavItem[] = [
  { title: "Overview", href: "/org", icon: LayoutDashboard },
  { title: "Application", href: "/org/apply", icon: FileText },
  { title: "Campaigns", href: "/org/campaigns", icon: Megaphone },
  { title: "Donations", href: "/org/donations", icon: HandCoins },
  { title: "Payouts", href: "/org/payouts", icon: Banknote },
];

/** Which panel a shell component is drawn in. */
export type Area = "admin" | "org";

export const AREAS = {
  admin: {
    items: navItems,
    home: "/admin",
    label: "Admin",
    signedOut: "/admin/login",
  },
  org: {
    items: orgNavItems,
    home: "/org",
    label: "Organization",
    signedOut: "/org/login",
  },
} as const;

/** The nav item for a path: exact for the home page, by prefix otherwise. */
export function activeItem(pathname: string, area: Area = "admin") {
  const { items, home } = AREAS[area];
  return items.find((item) =>
    item.href === home
      ? pathname === home
      : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
