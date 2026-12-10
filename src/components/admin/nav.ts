import {
  HandCoins,
  Megaphone,
  LayoutDashboard,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Shown to owners only. */
  ownerOnly?: boolean;
};

export const navItems: NavItem[] = [
  { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { title: "Donations", href: "/admin/donations", icon: HandCoins },
  { title: "Campaigns", href: "/admin/campaigns", icon: Megaphone },
  { title: "Users", href: "/admin/users", icon: Users, ownerOnly: true },
  {
    title: "Login log",
    href: "/admin/logins",
    icon: ShieldCheck,
    ownerOnly: true,
  },
];

/** The nav item for a path: exact for the dashboard, by prefix otherwise. */
export function activeItem(pathname: string) {
  return navItems.find((item) =>
    item.href === "/admin"
      ? pathname === "/admin"
      : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
