import { describe, expect, it } from "vitest";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { PERMISSIONS, type Permission } from "@/features/permissions/types";
import type { Portal } from "@/lib/api/types";

import {
    NAV_CONFIG,
    buildAccountNav,
    buildVisibleNav,
    findActiveEntry,
    findActiveHref,
    navLabelFor,
    type NavEntry,
} from "./nav";

// covers: spec 0005 AC-12, AC-13; spec 0004 AC-5 (nav maps), AC-6 (visibility), AC-7 (active item), AC-18 (labels by portal)

const ALL = PERMISSIONS;
const PORTALS: readonly Portal[] = ["TENANT", "PLATFORM"];

function hrefsOf(entries: readonly NavEntry[]): string[] {
    return entries.flatMap(entry =>
        entry.kind === "link"
            ? [entry.href]
            : entry.children.map(child => child.href),
    );
}

describe("NAV_CONFIG", () => {
    it("lists the Figma entries in order for each portal", () => {
        expect(NAV_CONFIG.TENANT.map(e => e.label)).toEqual([
            "Dashboard",
            "People & Care",
            "Visits & Operations",
            "Clinical Management",
            "Finance",
            "Training & LMS",
            "Compliance",
            "Communication",
            "Reports",
            "Staff Management",
        ]);
        expect(NAV_CONFIG.PLATFORM.map(e => e.label)).toEqual([
            "Dashboard",
            "Tenant Management",
            "Subscription Plans",
            "Billings",
            "Subscription Renewals",
            "Platform Monitoring",
            "Operational Metrics",
            "Audit Logs",
            "Communications",
            "Support",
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
    // covers: spec 0012 (Care & Staff read also opens Staff Management)
    // and spec 0031 (People & Care is patient records, which Care & Staff does not open)
    it("shows a KYC Officer Dashboard and Staff Management", () => {
        const nav = buildVisibleNav(
            "TENANT",
            stubAdminUser("kyc@careconnect.test").permissions,
        );
        expect(nav.map(e => e.label)).toEqual([
            "Dashboard",
            "Staff Management",
        ]);
    });

    // covers: spec 0031 AC-1
    it("shows People & Care as one link, to tenant admins who can read patients", () => {
        const people = (portal: Portal, email: string) =>
            buildVisibleNav(portal, stubAdminUser(email).permissions).find(
                e => e.label === "People & Care",
            );
        expect(people("TENANT", "anyone@careconnect.test")).toMatchObject({
            kind: "link",
            href: "/patients",
        });
        expect(people("TENANT", "finance@careconnect.test")).toBeUndefined();
        expect(
            buildVisibleNav("PLATFORM", ALL).map(e => e.label),
        ).not.toContain("People & Care");
    });

    // covers: spec 0030 AC-1
    it("shows Training & LMS only to tenant admins who can read it", () => {
        const training = (portal: Portal, email: string) =>
            buildVisibleNav(portal, stubAdminUser(email).permissions).find(
                e => e.label === "Training & LMS",
            );
        const entry = training("TENANT", "anyone@careconnect.test");
        expect(entry && hrefsOf([entry as NavEntry])).toEqual([
            "/training/courses",
            "/training/matrix",
        ]);
        expect(training("TENANT", "finance@careconnect.test")).toBeUndefined();
        expect(
            buildVisibleNav("PLATFORM", ALL).map(e => e.label),
        ).not.toContain("Training & LMS");
    });

    it("never shows a Platform item to a Tenant Super Admin", () => {
        const hrefs = hrefsOf(buildVisibleNav("TENANT", ALL));
        for (const href of [
            "/tenants",
            "/plans",
            "/billing",
            "/renewals",
            "/monitoring",
            "/metrics",
            "/audit",
            "/escalations",
        ]) {
            expect(hrefs).not.toContain(href);
        }
    });

    it("shows a Platform Super Admin the whole Platform map", () => {
        expect(buildVisibleNav("PLATFORM", ALL).map(e => e.label)).toEqual(
            NAV_CONFIG.PLATFORM.map(e => e.label),
        );
    });

    it("shows only Dashboard to an admin with no permissions", () => {
        for (const portal of PORTALS) {
            expect(buildVisibleNav(portal, []).map(e => e.label)).toEqual([
                "Dashboard",
            ]);
        }
    });

    it("points a group at its first visible page", () => {
        const settings = buildVisibleNav("PLATFORM", [
            "SYSTEM_CONFIGURATION.read",
        ]).find(e => e.label === "Settings");
        expect(settings?.href).toBe("/settings/system-parameters");
    });

    // covers: spec 0017 (Visits & Operations expands to the two Figma pages)
    it("shows the Visits & Operations group with its two pages", () => {
        const nav = buildVisibleNav("TENANT", ["VISITS_OPERATIONS.read"]);
        const visits = nav.find(e => e.label === "Visits & Operations");
        expect(visits?.kind).toBe("group");
        if (visits && visits.kind !== "link") {
            expect(visits.children.map(c => c.href)).toEqual([
                "/visits",
                "/visits/map",
            ]);
        }
        expect(findActiveHref("/visits/map", nav)).toBe("/visits/map");
        expect(findActiveHref("/visits/VIS-00156", nav)).toBe("/visits");
    });

    // covers: spec 0013 (Compliance expands to the two Figma sections)
    it("shows the Compliance group with its two pages to Compliance read", () => {
        const nav = buildVisibleNav("TENANT", ["COMPLIANCE.read"]);
        const compliance = nav.find(e => e.label === "Compliance");
        expect(compliance?.kind).toBe("group");
        expect(compliance?.href).toBe("/compliance/consent");
        if (compliance && compliance.kind !== "link") {
            expect(compliance.children.map(c => c.href)).toEqual([
                "/compliance/consent",
                "/compliance/ndpr",
            ]);
        }
    });

    // covers: spec 0015 (Communication expands to the two Figma sections)
    it("shows the Communication group with its two pages to Communication read", () => {
        const nav = buildVisibleNav("TENANT", ["COMMUNICATION.read"]);
        const communication = nav.find(e => e.label === "Communication");
        expect(communication?.kind).toBe("group");
        expect(communication?.href).toBe("/communication/safeguarding");
        if (communication && communication.kind !== "link") {
            expect(communication.children.map(c => c.href)).toEqual([
                "/communication/safeguarding",
                "/communication/messages",
            ]);
        }
    });

    // covers: spec 0015 (a Clinical Manager sees only Safeguarding logs)
    it("shows a Clinical Manager only Safeguarding logs under Communication", () => {
        const nav = buildVisibleNav(
            "TENANT",
            stubAdminUser("clinical@careconnect.test").permissions,
        );
        const communication = nav.find(e => e.label === "Communication");
        expect(communication?.href).toBe("/communication/safeguarding");
        if (communication && communication.kind !== "link") {
            expect(communication.children.map(c => c.label)).toEqual([
                "Safeguarding logs",
            ]);
        }
    });

    // covers: spec 0011 AC-1 (the five clinical pages, tenant portal only)
    it("lists the five clinical pages to Clinical Management read only", () => {
        const clinical = (portal: Portal, permissions: readonly Permission[]) =>
            buildVisibleNav(portal, permissions).find(
                e => e.label === "Clinical Management",
            );
        const group = clinical("TENANT", ["CLINICAL_MANAGEMENT.read"]);
        expect(group && hrefsOf([group])).toEqual([
            "/clinical/incidents",
            "/clinical/ews",
            "/clinical/emar",
            "/clinical/biometrics",
            "/clinical/reviews",
        ]);
        expect(
            clinical(
                "TENANT",
                ALL.filter(p => !p.startsWith("CLINICAL_MANAGEMENT.")),
            ),
        ).toBeUndefined();
        expect(clinical("PLATFORM", ALL)).toBeUndefined();
    });

    // covers: spec 0019 (System parameters is on the platform portal only)
    it("shows System parameters after Sessions, never to a tenant", () => {
        const settings = buildVisibleNav("PLATFORM", ALL).find(
            e => e.label === "Settings",
        );
        if (!settings || settings.kind === "link") throw new Error("no group");
        const labels = settings.children.map(c => c.label);
        expect(labels[labels.indexOf("Sessions") + 1]).toBe(
            "System parameters",
        );
        expect(
            resolveRouteAccess("/settings/system-parameters", ALL, "TENANT"),
        ).toBe("deny");
    });

    // covers: spec 0028 (the Figma Settings menu)
    it("lists the five Figma pages under the platform's Settings", () => {
        const settings = NAV_CONFIG.PLATFORM.find(e => e.label === "Settings");
        if (!settings || settings.kind === "link") throw new Error("no group");
        expect(settings.children.map(c => c.label)).toEqual([
            "Roles",
            "Admins",
            "Sessions",
            "System parameters",
            "Regulatory & Compliance",
        ]);
    });

    it("shows the Platform Owner Tenant Management", () => {
        const admin = stubAdminUser("platform@careconnect.test");
        const labels = buildVisibleNav(admin.portal, admin.permissions).map(
            e => e.label,
        );
        expect(labels).toContain("Tenant Management");
    });
});

// covers: the Figma organisation menu (4642:173210), which holds the tenant's Settings
describe("buildAccountNav", () => {
    const hrefs = (email: string) => {
        const admin = stubAdminUser(email);
        return buildAccountNav(admin.portal, admin.permissions)?.children.map(
            c => c.href,
        );
    };

    it("lists the five Figma pages, in order, for the built in Tenant Admin", () => {
        const admin = stubAdminUser("anyone@careconnect.test");
        const settings = buildAccountNav(admin.portal, admin.permissions);
        expect(settings?.children.map(c => [c.label, c.href])).toEqual([
            ["Organization profile", "/settings"],
            ["Notification settings", "/settings/notifications"],
            ["Role management", "/roles"],
            ["Admin management", "/admins"],
            ["Session management", "/settings/sessions"],
        ]);
    });

    it("is null for a Read Only Viewer and a custom tenant role", () => {
        expect(hrefs("readonly@careconnect.test")).toBeUndefined();
        expect(hrefs("finance@careconnect.test")).toBeUndefined();
    });

    it("keeps only the pages each permission opens", () => {
        const pages = (permission: Permission) =>
            buildAccountNav("TENANT", [permission])?.children.map(c => c.href);
        expect(pages("SYSTEM_CONFIGURATION.read")).toEqual([
            "/settings",
            "/settings/notifications",
        ]);
        expect(pages("ACCESS_MANAGEMENT.read")).toEqual([
            "/roles",
            "/admins",
            "/settings/sessions",
        ]);
    });

    it("is null on the platform, which keeps its Settings group", () => {
        expect(buildAccountNav("PLATFORM", ALL)).toBeNull();
    });
});

describe("findActiveHref", () => {
    const settings = buildAccountNav("TENANT", ALL);
    if (!settings) throw new Error("no settings");
    const nav = [...buildVisibleNav("TENANT", ALL), settings];

    it("picks the longest match, so Notifications beats Organization profile", () => {
        expect(findActiveHref("/settings/notifications", nav)).toBe(
            "/settings/notifications",
        );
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
        expect(findActiveHref("/patients/123", nav)).toBe("/patients");
        expect(findActiveHref("/patientsx", nav)).toBeNull();
    });

    it("finds the top level entry for the active page", () => {
        expect(findActiveEntry("/patients", nav)?.label).toBe("People & Care");
        expect(findActiveEntry("/settings/sessions", nav)?.label).toBe(
            "Settings",
        );
        expect(findActiveEntry("/", nav)?.label).toBe("Dashboard");
        expect(findActiveEntry(null, nav)).toBeNull();
    });
});

describe("navLabelFor", () => {
    it("uses each portal's own label", () => {
        expect(navLabelFor("/roles", "TENANT")).toBe("Role management");
        expect(navLabelFor("/roles", "PLATFORM")).toBe("Roles");
        expect(navLabelFor("/tenants", "PLATFORM")).toBe("Tenant Management");
    });
});

// covers: spec 0014 AC-1
describe("the Reports group", () => {
    const reportsFor = (email: string, portal: Portal) =>
        buildVisibleNav(portal, stubAdminUser(email).permissions).find(
            ({ label }) => label === "Reports",
        );

    it("holds both pages for an admin with Reports read", () => {
        expect(reportsFor("readonly@careconnect.test", "TENANT")).toMatchObject(
            {
                children: [
                    {
                        label: "Satisfaction rating",
                        href: "/reports/satisfaction",
                    },
                    {
                        label: "Operational & care",
                        href: "/reports/operational",
                    },
                ],
            },
        );
    });

    it("is not there without Reports read, or for the platform team", () => {
        expect(reportsFor("kyc@careconnect.test", "TENANT")).toBeUndefined();
        expect(
            reportsFor("platform@careconnect.test", "PLATFORM"),
        ).toBeUndefined();
    });
});
