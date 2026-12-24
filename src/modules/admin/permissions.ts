/**
 * Admin permissions. A super admin has all of them; everyone else gets the
 * ones their role lists. Roles themselves, and who has which role, are
 * managed by super admins only, so nobody can raise their own access.
 */
export type Permission =
  | "donations.view"
  | "donations.manage"
  | "campaigns.view"
  | "campaigns.manage"
  | "organizations.view"
  | "organizations.manage"
  | "users.view"
  | "users.manage"
  | "logins.view"
  | "payouts.view"
  | "payouts.approve"
  | "payouts.final";

type AreaInfo = {
  area: string;
  label: string;
  view: { permission: Permission; text: string };
  manage: { permission: Permission; text: string } | null;
  /** A second "manage" permission, shown under the first. */
  extra?: { permission: Permission; text: string };
};

/** The permissions screen: one row per area, with "view" and "manage". */
export const PERMISSION_AREAS: AreaInfo[] = [
  {
    area: "donations",
    label: "Donations",
    view: {
      permission: "donations.view",
      text: "See donations, donors and totals.",
    },
    manage: {
      permission: "donations.manage",
      text: "Change the platform fee and the Zakat al-Fitr, Fidya and Kaffarah amounts.",
    },
  },
  {
    area: "campaigns",
    label: "Campaigns",
    view: {
      permission: "campaigns.view",
      text: "See campaigns and requests from organizations.",
    },
    manage: {
      permission: "campaigns.manage",
      text: "Create, edit, publish, delete and review campaigns.",
    },
  },
  {
    area: "organizations",
    label: "Organizations",
    view: {
      permission: "organizations.view",
      text: "See applications, documents and people.",
    },
    manage: {
      permission: "organizations.manage",
      text: "Approve, send back, reject and suspend organizations, and see full bank account numbers.",
    },
  },
  {
    area: "users",
    label: "Users",
    view: {
      permission: "users.view",
      text: "See accounts, devices and sign-in history.",
    },
    manage: {
      permission: "users.manage",
      text: "Add people (they get an invite email) and sign people out of their devices.",
    },
  },
  {
    area: "payouts",
    label: "Payouts",
    view: {
      permission: "payouts.view",
      text: "See payout requests, balances and transfer proof.",
    },
    manage: {
      permission: "payouts.approve",
      text: "First approval: approve or reject requests, see full bank account numbers, and record the bank transfer.",
    },
    extra: {
      permission: "payouts.final",
      text: "Final approval: approve or reject payouts after the first approval. Nobody gives both approvals on one payout.",
    },
  },
  {
    area: "logins",
    label: "Login log",
    view: {
      permission: "logins.view",
      text: "See every sign-in attempt and where it came from.",
    },
    manage: null,
  },
];

/** Each permission that needs another to make sense, mapped to its "view". */
const VIEW_OF = new Map<Permission, Permission>(
  PERMISSION_AREAS.flatMap((a) =>
    [a.manage, a.extra].flatMap((p) =>
      p ? [[p.permission, a.view.permission] as const] : [],
    ),
  ),
);

export const ALL_PERMISSIONS: Permission[] = PERMISSION_AREAS.flatMap((a) => [
  a.view.permission,
  ...(a.manage ? [a.manage.permission] : []),
  ...(a.extra ? [a.extra.permission] : []),
]);

const known = new Set<string>(ALL_PERMISSIONS);

/**
 * Keeps only known permissions, in a fixed order, and adds "view" wherever
 * a manage permission is given: managing something you cannot see makes no
 * sense.
 */
export function cleanPermissions(values: Iterable<string>): Permission[] {
  const set = new Set<string>();
  for (const value of values) {
    if (!known.has(value)) continue;
    set.add(value);
    const view = VIEW_OF.get(value as Permission);
    if (view) set.add(view);
  }
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}
