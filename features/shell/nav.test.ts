import { describe, expect, it } from "vitest";

import type { AdminPortal } from "@/features/auth/types";
import { DEFAULT_ROLE_PERMISSIONS } from "@/features/permissions/catalog";
import { resolveRouteAccess } from "@/features/permissions/routes";

import {
    NAV_CONFIG,
    buildVisibleNav,
    findActiveEntry,
    findActiveHref,
    navLabelFor,
    type NavEntry,
} from "./nav";

// covers: spec 0004 AC-5 (nav maps), AC-6 (visibility), AC-7 (active item), AC-18 (labels by portal)

const ALL = DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN;
const PORTALS: readonly AdminPortal[] = ["tenant", "platform"];

function hrefsOf(entries: readonly NavEntry[]): string[] {
    return entries.flatMap(entry =>
        entry.kind === "link"
            ? [entry.href]
            : entry.children.map(child => child.href),
    );
}

describe("NAV_CONFIG", () => {
    it("lists the Figma entries in order for each portal", () => {
        expect(NAV_CONFIG.tenant.map(e => e.label)).toEqual([
            "Dashboard",
            "People & Care",
            "Visits & Operations",
            "Clinical Management",
            "Finance",
            "Training & Competency",
            "Compliance",
            "Communication",
            "Reports",
            "Settings",
        ]);
        expect(NAV_CONFIG.platform.map(e => e.label)).toEqual([
            "Dashboard",
            "Tenant Management",
            "Subscriptions & Billing",
            "Platform Monitoring",
            "Support & Escalation",
            "Settings",
        ]);
    });

    for (const portal of PORTALS) {
        it(`gives every ${portal} href a route a Super Admin may open`, () => {
            for (const href of hrefsOf(NAV_CONFIG[portal])) {
                expect(resolveRouteAccess(href, ALL, portal), href).toBe(
                    "allow",
                );
            }
        });
    }
});

describe("buildVisibleNav", () => {
    it("shows a KYC Officer Dashboard and People & Care (KYC, Users)", () => {
        const nav = buildVisibleNav(
            "tenant",
            DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER,
        );
        expect(nav.map(e => e.label)).toEqual(["Dashboard", "People & Care"]);
        const people = nav[1];
        expect(people.kind).toBe("section");
        expect(people.href).toBe("/kyc");
        if (people.kind !== "link") {
            expect(people.children.map(c => c.label)).toEqual(["KYC", "Users"]);
        }
    });

    it("hides the Settings group from a Read Only Viewer", () => {
        const nav = buildVisibleNav(
            "tenant",
            DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER,
        );
        expect(nav.map(e => e.label)).not.toContain("Settings");
    });

    it("never shows Training & Competency, which has no pages yet", () => {
        expect(buildVisibleNav("tenant", ALL).map(e => e.label)).not.toContain(
            "Training & Competency",
        );
    });

    it("never shows a Platform item to a Tenant Super Admin", () => {
        const hrefs = hrefsOf(buildVisibleNav("tenant", ALL));
        for (const href of [
            "/tenants",
            "/billing",
            "/monitoring",
            "/escalations",
        ]) {
            expect(hrefs).not.toContain(href);
        }
    });

    it("shows a Platform Super Admin the whole Platform map", () => {
        expect(buildVisibleNav("platform", ALL).map(e => e.label)).toEqual(
            NAV_CONFIG.platform.map(e => e.label),
        );
    });

    it("shows only Dashboard to an admin with no permissions", () => {
        for (const portal of PORTALS) {
            expect(buildVisibleNav(portal, []).map(e => e.label)).toEqual([
                "Dashboard",
            ]);
        }
    });

    it("points a section at its first visible page", () => {
        const nav = buildVisibleNav("tenant", ["payroll.view", "fx.view"]);
        const finance = nav.find(e => e.label === "Finance");
        expect(finance?.href).toBe("/payroll");
    });
});

describe("findActiveHref", () => {
    const nav = buildVisibleNav("tenant", ALL);

    it("picks the longest match, so Staff beats Organization Settings", () => {
        expect(findActiveHref("/settings/staff", nav)).toBe("/settings/staff");
        expect(findActiveHref("/settings", nav)).toBe("/settings");
        expect(findActiveHref("/settings/sessions/123", nav)).toBe(
            "/settings/sessions",
        );
    });

    it("matches home only on / itself", () => {
        expect(findActiveHref("/", nav)).toBe("/");
        expect(findActiveHref("/unknown", nav)).toBeNull();
    });

    it("matches whole segments only", () => {
        expect(findActiveHref("/kyc/123", nav)).toBe("/kyc");
        expect(findActiveHref("/kycx", nav)).toBeNull();
    });

    it("finds the top level entry for the active page", () => {
        expect(findActiveEntry("/kyc", nav)?.label).toBe("People & Care");
        expect(findActiveEntry("/settings/staff", nav)?.label).toBe("Settings");
        expect(findActiveEntry("/", nav)?.label).toBe("Dashboard");
        expect(findActiveEntry(null, nav)).toBeNull();
    });
});

describe("navLabelFor", () => {
    it("uses each portal's own label", () => {
        expect(navLabelFor("/roles", "tenant")).toBe("Role Management");
        expect(navLabelFor("/roles", "platform")).toBe("Roles");
        expect(navLabelFor("/tenants", "platform")).toBe("Tenant Management");
    });
});
