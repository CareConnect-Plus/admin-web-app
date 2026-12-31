import {
    BarChartVIcon,
    BellIcon,
    BookOpenIcon,
    CalendarAltIcon,
    CalendarTickIcon,
    ChartUpIcon,
    ChatIcon,
    HeadsetIcon,
    HeartBeatIcon,
    MessagesIcon,
    MoneyIcon,
    NewspaperIcon,
    PcIcon,
    PcUserIcon,
    PieChartIcon,
    SettingsIcon,
    ShieldTickIcon,
    UserGroupIcon,
    UserIcon,
    UsersIcon,
    WalletIcon,
    type NavIcon,
} from "@/features/shell/icons";

import { resolveRouteAccess } from "@/features/permissions/routes";
import type { Permission } from "@/features/permissions/types";
import type { Portal } from "@/lib/api/types";

/** One page inside a section or group. Every `href` has a route entry (spec 0004 AC-5). */
export type NavChild = { label: string; href: string };

/**
 * A top level sidebar entry (spec 0004). A `link` is one page. A `section`
 * links to its first allowed page and shows its pages as tabs. A `group`
 * (Visits & Operations, Clinical Management, Finance, Training & LMS, Compliance, Communication, Communications, Reports, Staff Management and the platform's Settings) expands in the sidebar to list
 * its pages.
 */
export type NavEntry =
    | { kind: "link"; label: string; icon: NavIcon; href: string }
    | {
          kind: "section" | "group";
          label: string;
          icon: NavIcon;
          children: readonly NavChild[];
      };

/** A `NavEntry` after `buildVisibleNav`: hidden pages removed, every entry has an `href`. */
export type VisibleNavEntry =
    | { kind: "link"; label: string; icon: NavIcon; href: string }
    | {
          kind: "section" | "group";
          label: string;
          icon: NavIcon;
          /** The first visible child's `href`. */
          href: string;
          children: readonly NavChild[];
      };

/** A page in the organisation menu: like any other, with its own icon. */
export type AccountNavChild = NavChild & {
    icon: NavIcon;
    /** Named in the header, with its icon, in place of "Settings" (spec 0032). */
    headerLabel?: string;
};

/** The settings pages behind the sidebar's account card, as one group. */
export type AccountNavEntry = {
    kind: "group";
    label: string;
    icon: NavIcon;
    children: readonly AccountNavChild[];
};

/** An `AccountNavEntry` after `buildAccountNav`. */
export type VisibleAccountNav = AccountNavEntry & { href: string };

/**
 * Both portals' sidebars, from the Figma frames (Platform `4057:30464`,
 * Tenant `4057:25970`; icons from the sidebar `4098:22921`). Adding a page means a `ROUTE_PERMISSIONS` entry in
 * the same change; the nav test fails otherwise.
 */
export const NAV_CONFIG: Record<Portal, readonly NavEntry[]> = {
    TENANT: [
        { kind: "link", label: "Dashboard", icon: PieChartIcon, href: "/" },
        {
            // One plain link, as in the Figma People & Care frames (spec 0031).
            kind: "link",
            label: "People & Care",
            icon: UserGroupIcon,
            href: "/patients",
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0017).
            kind: "group",
            label: "Visits & Operations",
            icon: CalendarTickIcon,
            children: [
                // The Figma Visits & Operations sections (spec 0017).
                { label: "Visits", href: "/visits" },
                { label: "Live visit map", href: "/visits/map" },
            ],
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0011).
            kind: "group",
            label: "Clinical Management",
            icon: HeartBeatIcon,
            children: [
                // The Figma Clinical Management sections (spec 0011).
                { label: "Incident logs", href: "/clinical/incidents" },
                { label: "EWS/NEWS2", href: "/clinical/ews" },
                { label: "eMAR/Medication", href: "/clinical/emar" },
                { label: "Biometrics", href: "/clinical/biometrics" },
                { label: "Clinical review", href: "/clinical/reviews" },
            ],
        },
        {
            // Expands in the sidebar like Settings, as in the Figma frames (spec 0010).
            kind: "group",
            label: "Finance",
            icon: WalletIcon,
            children: [
                // The Figma Finance sections (spec 0010).
                { label: "Earnings settlement", href: "/finance/settlements" },
                { label: "Direct debit", href: "/finance/direct-debit" },
                { label: "Invoices", href: "/finance/invoices" },
                { label: "Payouts", href: "/finance/payouts" },
                { label: "Pay bands", href: "/finance/pay-bands" },
                { label: "Deductions", href: "/finance/deductions" },
                { label: "Financial reports", href: "/finance/reports" },
            ],
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0030).
            kind: "group",
            label: "Training & LMS",
            icon: BookOpenIcon,
            children: [
                { label: "LMS course", href: "/training/courses" },
                { label: "Training matrix", href: "/training/matrix" },
            ],
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0013).
            kind: "group",
            label: "Compliance",
            icon: ShieldTickIcon,
            children: [
                // The Figma Compliance sections (spec 0013).
                { label: "Consent audit log", href: "/compliance/consent" },
                { label: "NDPR audit report", href: "/compliance/ndpr" },
            ],
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0015).
            kind: "group",
            label: "Communication",
            icon: ChatIcon,
            children: [
                // The Figma Communication sections (spec 0015).
                {
                    label: "Safeguarding logs",
                    href: "/communication/safeguarding",
                },
                {
                    label: "Internal messaging",
                    href: "/communication/messages",
                },
            ],
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0014).
            kind: "group",
            label: "Reports",
            icon: BarChartVIcon,
            children: [
                { label: "Satisfaction rating", href: "/reports/satisfaction" },
                { label: "Operational & care", href: "/reports/operational" },
            ],
        },
        {
            // Expands in the sidebar, as in the Figma frames (spec 0012).
            kind: "group",
            label: "Staff Management",
            icon: UsersIcon,
            children: [
                { label: "Staff", href: "/staff" },
                { label: "Staff types", href: "/staff/types" },
            ],
        },
    ],
    PLATFORM: [
        { kind: "link", label: "Dashboard", icon: PieChartIcon, href: "/" },
        {
            kind: "link",
            label: "Tenant Management",
            icon: UserGroupIcon,
            href: "/tenants",
        },
        {
            // The Figma Subscription Plans page (spec 0022).
            kind: "link",
            label: "Subscription Plans",
            icon: WalletIcon,
            href: "/plans",
        },
        {
            kind: "link",
            label: "Billings",
            icon: MoneyIcon,
            href: "/billing",
        },
        {
            // The Figma Subscription Renewals page (spec 0021).
            kind: "link",
            label: "Subscription Renewals",
            icon: CalendarAltIcon,
            href: "/renewals",
        },
        {
            kind: "link",
            label: "Platform Monitoring",
            icon: ChartUpIcon,
            href: "/monitoring",
        },
        {
            // The Figma Operational Metrics section (spec 0023).
            kind: "link",
            label: "Operational Metrics",
            icon: BarChartVIcon,
            href: "/metrics",
        },
        {
            // The Figma Audit Log section (spec 0020).
            kind: "link",
            label: "Audit Logs",
            icon: NewspaperIcon,
            href: "/audit",
        },
        {
            // The Figma Communications section, not the tenant one (spec 0026).
            kind: "group",
            label: "Communications",
            icon: MessagesIcon,
            children: [
                {
                    label: "Notifications templates",
                    href: "/notification-templates",
                },
                { label: "Announcements", href: "/announcements" },
            ],
        },
        {
            // The Figma Support section: tickets tenants escalated to L3 (spec 0027).
            kind: "link",
            label: "Support",
            icon: HeadsetIcon,
            href: "/escalations",
        },
        {
            kind: "group",
            label: "Settings",
            icon: SettingsIcon,
            // The five pages in the Figma menu, in its order (spec 0028).
            children: [
                { label: "Roles", href: "/roles" },
                // The Figma Admin Management section (spec 0028).
                { label: "Admins", href: "/admins" },
                { label: "Sessions", href: "/settings/sessions" },
                {
                    // The Figma System Parameters section (spec 0019).
                    label: "System parameters",
                    href: "/settings/system-parameters",
                },
                // The Figma Regulatory & Compliance settings page (spec 0018).
                {
                    label: "Regulatory & Compliance",
                    href: "/settings/regulatory-compliance",
                },
            ],
        },
    ],
};

/**
 * Settings that open from the sidebar's account card instead of the nav
 * (Figma `4642:173210`). Tenant only: the platform keeps its Settings group.
 */
export const ACCOUNT_NAV: Record<Portal, AccountNavEntry | null> = {
    TENANT: {
        kind: "group",
        label: "Settings",
        icon: SettingsIcon,
        children: [
            {
                label: "Organization profile",
                href: "/settings",
                icon: UserIcon,
                headerLabel: "Organization Profile",
            },
            {
                label: "Notification settings",
                href: "/settings/notifications",
                icon: BellIcon,
            },
            { label: "Role management", href: "/roles", icon: PcUserIcon },
            { label: "Admin management", href: "/admins", icon: UsersIcon },
            {
                label: "Session management",
                href: "/settings/sessions",
                icon: PcIcon,
            },
        ],
    },
    PLATFORM: null,
};

/**
 * The sidebar this admin sees: entries and pages they may open, through the
 * same `resolveRouteAccess` the guard uses, so nav and guard always agree.
 * A section or group with no visible page is dropped.
 */
export function buildVisibleNav(
    portal: Portal,
    permissions: readonly Permission[],
): VisibleNavEntry[] {
    const allowed = (href: string) =>
        resolveRouteAccess(href, permissions, portal) === "allow";

    const visible: VisibleNavEntry[] = [];
    for (const entry of NAV_CONFIG[portal]) {
        if (entry.kind === "link") {
            if (allowed(entry.href)) visible.push(entry);
            continue;
        }
        const children = entry.children.filter(child => allowed(child.href));
        if (children.length > 0) {
            visible.push({ ...entry, href: children[0].href, children });
        }
    }
    return visible;
}

/**
 * The account card's settings pages this admin may open, by the same rule as
 * `buildVisibleNav`. Null when the portal has none, or none is allowed.
 */
export function buildAccountNav(
    portal: Portal,
    permissions: readonly Permission[],
): VisibleAccountNav | null {
    const entry = ACCOUNT_NAV[portal];
    if (!entry) return null;
    const children = entry.children.filter(
        child =>
            resolveRouteAccess(child.href, permissions, portal) === "allow",
    );
    if (children.length === 0) return null;
    return { ...entry, href: children[0].href, children };
}

/** Whole segment prefix match; `/` matches only itself. */
function matchesHref(pathname: string, href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The visible page `href` that best matches `pathname` (longest whole
 * segment prefix), or null. `/settings/sessions` picks Session management,
 * never Organization profile (`/settings`).
 */
export function findActiveHref(
    pathname: string,
    visibleNav: readonly VisibleNavEntry[],
): string | null {
    let best: string | null = null;
    const consider = (href: string) => {
        if (
            matchesHref(pathname, href) &&
            (best === null || href.length > best.length)
        ) {
            best = href;
        }
    };
    for (const entry of visibleNav) {
        if (entry.kind === "link") consider(entry.href);
        else entry.children.forEach(child => consider(child.href));
    }
    return best;
}

/** The top level entry holding `activeHref`, or null. */
export function findActiveEntry(
    activeHref: string | null,
    visibleNav: readonly VisibleNavEntry[],
): VisibleNavEntry | null {
    if (activeHref === null) return null;
    return (
        visibleNav.find(entry =>
            entry.kind === "link"
                ? entry.href === activeHref
                : entry.children.some(child => child.href === activeHref),
        ) ?? null
    );
}

/** The label of a page in this portal's sidebar or account menu (labels differ by portal). */
export function navLabelFor(href: string, portal: Portal): string {
    const accountNav = ACCOUNT_NAV[portal];
    const entries: readonly NavEntry[] = accountNav
        ? [...NAV_CONFIG[portal], accountNav]
        : NAV_CONFIG[portal];
    for (const entry of entries) {
        if (entry.kind === "link" && entry.href === href) return entry.label;
        if (entry.kind !== "link") {
            const child = entry.children.find(c => c.href === href);
            if (child) return child.label;
        }
    }
    if (process.env.NODE_ENV === "development") {
        throw new Error(`[shell] ${href} is not in the ${portal} nav.`);
    }
    return "";
}
