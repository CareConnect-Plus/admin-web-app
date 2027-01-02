import { describe, expect, it } from "vitest";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import type { Portal } from "@/lib/api/types";

import { can } from "./can";
import {
    ROUTE_PERMISSIONS,
    isSignInPath,
    resolvePostSignInPath,
    resolveRouteAccess,
    signInPathFor,
    signInPathForRoute,
} from "./routes";

import { PERMISSIONS } from "./types";

// covers: spec 0003 AC-6 (route map and path normalising), AC-9 (safe next), AC-13 (home always open), AC-16 (every role by every route); spec 0004 AC-4 (portal scoping); spec 0005 AC-12, AC-13 (module route map, stub fixtures)

const ALL = PERMISSIONS;
const KYC = stubAdminUser("kyc@careconnect.test").permissions;
// Every tenant stub role can read Care & Staff, so the "no access to /kyc"
// cases use a hand built list.
const TICKETS_ONLY: typeof ALL = ["COMMUNICATION.read", "COMMUNICATION.write"];
const PORTALS: readonly Portal[] = ["TENANT", "PLATFORM"];
const FIXTURE_EMAILS = [
    "platform@careconnect.test",
    "clinical@careconnect.test",
    "finance@careconnect.test",
    "kyc@careconnect.test",
    "supervisors@careconnect.test",
    "support@careconnect.test",
    "readonly@careconnect.test",
    "anyone@careconnect.test",
];

/** Page level entries deeper than a section root that need more than view access. */
const ROLE_PAGES = ["/roles/new", "/roles/edit"];
/** Creating and editing finance records (spec 0010). */
const FINANCE_PAGES = [
    "/finance/invoices/new",
    "/finance/invoices/edit",
    "/finance/deductions/new",
    "/finance/deductions/edit",
];
/** Safeguarding also opens to Clinical Management read (spec 0015). */
const COMMUNICATION_PAGES = ["/communication/safeguarding"];
/** Creating and editing notification templates (spec 0026). */
const TEMPLATE_PAGES = [
    "/notification-templates/new",
    "/notification-templates/edit",
];
/** Provisioning and editing a tenant (spec 0029). */
const TENANT_PAGES = ["/tenants/new", "/tenants/edit"];
/** Creating and editing training courses (spec 0030). */
const TRAINING_PAGES = ["/training/courses/new", "/training/courses/edit"];
/** Adding and editing patients and their care plans (spec 0031). */
const PATIENT_PAGES = [
    "/patients/new",
    "/patients/edit",
    "/patients/care-plan",
];
const PAGE_ENTRIES = [
    ...ROLE_PAGES,
    ...FINANCE_PAGES,
    ...COMMUNICATION_PAGES,
    ...TEMPLATE_PAGES,
    ...TENANT_PAGES,
    ...TRAINING_PAGES,
    ...PATIENT_PAGES,
];
const SECTIONS = ROUTE_PERMISSIONS.filter(r => !PAGE_ENTRIES.includes(r.path));

describe("ROUTE_PERMISSIONS", () => {
    it("lists the 39 planned section roots once each", () => {
        const paths = SECTIONS.map(r => r.path);
        expect(paths).toHaveLength(39);
        expect(new Set(paths).size).toBe(39);
    });

    // covers: spec 0031 AC-1, AC-12 (patients are tenant only, forms need write)
    it("opens patients to the tenant only, and the forms to writers", () => {
        const reader: typeof ALL = ["PATIENT_CARE.read"];
        const writer: typeof ALL = [...reader, "PATIENT_CARE.write"];
        for (const path of ["/patients", "/patients/pc-128"]) {
            expect(resolveRouteAccess(path, reader, "TENANT")).toBe("allow");
            expect(resolveRouteAccess(path, KYC, "TENANT")).toBe("deny");
            expect(resolveRouteAccess(path, ALL, "PLATFORM")).toBe("deny");
        }
        for (const path of [
            "/patients/new",
            "/patients/edit/pc-128",
            "/patients/care-plan/pc-128",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT")).toBe("deny");
            expect(resolveRouteAccess(path, writer, "TENANT")).toBe("allow");
            expect(resolveRouteAccess(path, ALL, "PLATFORM")).toBe("deny");
        }
    });

    // covers: spec 0030 AC-1 (training is tenant only, the forms need write)
    it("opens training to the tenant only, and the forms to writers", () => {
        const reader: typeof ALL = ["TRAINING_LMS.read"];
        const writer: typeof ALL = [...reader, "TRAINING_LMS.write"];
        for (const path of [
            "/training/courses",
            "/training/courses/c-1",
            "/training/matrix",
            "/training/matrix/c-1",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, KYC, "TENANT"), path).toBe("deny");
            expect(resolveRouteAccess(path, ALL, "PLATFORM"), path).toBe(
                "deny",
            );
        }
        for (const path of [
            "/training/courses/new",
            "/training/courses/edit/c-1",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "deny",
            );
            expect(resolveRouteAccess(path, writer, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, ALL, "PLATFORM"), path).toBe(
                "deny",
            );
        }
    });

    // covers: spec 0016 (every support page needs Support read, tenant only)
    it("opens every support page to Support read", () => {
        const reader: typeof ALL = ["SUPPORT.read"];
        for (const path of ["/support", "/support/TCK-1044"]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(
                resolveRouteAccess(path, ["COMMUNICATION.read"], "TENANT"),
                path,
            ).not.toBe("allow");
            expect(resolveRouteAccess(path, reader, "PLATFORM"), path).toBe(
                "deny",
            );
        }
    });

    // covers: spec 0020 (the platform audit log, never on the tenant portal)
    it("opens the audit log to Platform Monitoring read, platform only", () => {
        const reader: typeof ALL = ["PLATFORM_MONITORING.read"];
        expect(resolveRouteAccess("/audit", reader, "PLATFORM")).toBe("allow");
        expect(
            resolveRouteAccess(
                "/audit",
                ["TENANT_MANAGEMENT.read"],
                "PLATFORM",
            ),
        ).toBe("deny");
        expect(resolveRouteAccess("/audit", ALL, "TENANT")).toBe("deny");
        expect(signInPathForRoute("/audit")).toBe("/platform/sign-in");
    });

    // covers: spec 0026 AC-1, AC-9 (platform communications, never on the tenant portal)
    it("opens Tenant Management to the platform only, and its forms to writers", () => {
        const reader: typeof ALL = ["TENANT_MANAGEMENT.read"];
        const writer: typeof ALL = [...reader, "TENANT_MANAGEMENT.write"];
        for (const path of ["/tenants", "/tenants/some-id"]) {
            expect(resolveRouteAccess(path, reader, "PLATFORM")).toBe("allow");
            expect(resolveRouteAccess(path, ALL, "TENANT")).toBe("deny");
            expect(signInPathForRoute(path)).toBe("/platform/sign-in");
        }
        // Provisioning also chooses a plan (spec 0029 AC-4).
        const planner: typeof ALL = [...writer, "SUBSCRIPTION_BILLING.read"];
        for (const [path, needed] of [
            ["/tenants/new", planner],
            ["/tenants/edit/some-id", writer],
        ] as const) {
            expect(resolveRouteAccess(path, reader, "PLATFORM")).toBe("deny");
            expect(resolveRouteAccess(path, needed, "PLATFORM")).toBe("allow");
            expect(resolveRouteAccess(path, ALL, "TENANT")).toBe("deny");
        }
        expect(resolveRouteAccess("/tenants/new", writer, "PLATFORM")).toBe(
            "deny",
        );
    });

    // covers: spec 0019 AC-1
    it("opens System Parameters to readers, on the platform portal only", () => {
        const path = "/settings/system-parameters";
        const others = ALL.filter(p => p !== "SYSTEM_CONFIGURATION.read");
        expect(
            resolveRouteAccess(path, ["SYSTEM_CONFIGURATION.read"], "PLATFORM"),
        ).toBe("allow");
        expect(resolveRouteAccess(path, others, "PLATFORM")).toBe("deny");
        expect(resolveRouteAccess(path, ALL, "TENANT")).toBe("deny");
        expect(signInPathForRoute(path)).toBe("/platform/sign-in");
    });

    it("opens platform communications to System Configuration, platform only", () => {
        const reader: typeof ALL = ["SYSTEM_CONFIGURATION.read"];
        const writer: typeof ALL = [...reader, "SYSTEM_CONFIGURATION.write"];
        for (const path of [
            "/announcements",
            "/announcements/some-id",
            "/notification-templates",
        ]) {
            expect(resolveRouteAccess(path, reader, "PLATFORM")).toBe("allow");
            expect(
                resolveRouteAccess(path, ["COMMUNICATION.read"], "PLATFORM"),
            ).toBe("deny");
            expect(resolveRouteAccess(path, ALL, "TENANT")).toBe("deny");
            expect(signInPathForRoute(path)).toBe("/platform/sign-in");
        }
        for (const path of [
            "/notification-templates/new",
            "/notification-templates/edit/some-id",
        ]) {
            expect(resolveRouteAccess(path, reader, "PLATFORM")).toBe("deny");
            expect(resolveRouteAccess(path, writer, "PLATFORM")).toBe("allow");
            expect(resolveRouteAccess(path, ALL, "TENANT")).toBe("deny");
        }
    });

    // covers: spec 0023 AC-1 (cross tenant metrics, never on the tenant portal)
    it("opens operational metrics to Platform Monitoring read, platform only", () => {
        const reader: typeof ALL = ["PLATFORM_MONITORING.read"];
        expect(resolveRouteAccess("/metrics", reader, "PLATFORM")).toBe(
            "allow",
        );
        expect(
            resolveRouteAccess(
                "/metrics",
                ["TENANT_MANAGEMENT.read"],
                "PLATFORM",
            ),
        ).toBe("deny");
        expect(resolveRouteAccess("/metrics", ALL, "TENANT")).toBe("deny");
        expect(signInPathForRoute("/metrics")).toBe("/platform/sign-in");
    });

    // covers: spec 0012 (every staff page needs Care & Staff read)
    it("opens every staff page to Care & Staff read", () => {
        const reader: typeof ALL = ["CARE_STAFF.read"];
        for (const path of [
            "/staff",
            "/staff/staff-00124",
            "/staff/types",
            "/staff/types/type-senior-carer",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, [], "TENANT"), path).not.toBe(
                "allow",
            );
        }
    });

    // covers: spec 0013 (every compliance page needs Compliance read)
    it("opens every compliance page to Compliance read", () => {
        const reader: typeof ALL = ["COMPLIANCE.read"];
        for (const path of [
            "/compliance",
            "/compliance/consent",
            "/compliance/ndpr",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, [], "TENANT"), path).not.toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, reader, "PLATFORM"), path).toBe(
                "deny",
            );
        }
    });

    // covers: spec 0014 AC-1 (Reports read opens both pages, tenant only)
    it("opens every report page to Reports & Analytics read", () => {
        const reader: typeof ALL = ["REPORTS_ANALYTICS.read"];
        for (const path of [
            "/reports",
            "/reports/satisfaction",
            "/reports/operational",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, KYC, "TENANT"), path).toBe("deny");
            expect(resolveRouteAccess(path, ALL, "PLATFORM"), path).toBe(
                "deny",
            );
        }
    });

    // covers: spec 0015 (Communication read opens every communication page)
    it("opens every communication page to Communication read", () => {
        const reader: typeof ALL = ["COMMUNICATION.read"];
        for (const path of [
            "/communication",
            "/communication/safeguarding",
            "/communication/safeguarding/SG-00042",
            "/communication/messages",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, [], "TENANT"), path).not.toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, reader, "PLATFORM"), path).toBe(
                "deny",
            );
        }
    });

    // covers: spec 0015 (the Clinical Manager reaches safeguarding, not messaging)
    it("opens safeguarding, but not messaging, to Clinical Management read", () => {
        const clinical = stubAdminUser("clinical@careconnect.test").permissions;
        for (const path of [
            "/communication/safeguarding",
            "/communication/safeguarding/SG-00042",
        ]) {
            expect(resolveRouteAccess(path, clinical, "TENANT"), path).toBe(
                "allow",
            );
        }
        expect(
            resolveRouteAccess("/communication/messages", clinical, "TENANT"),
        ).toBe("deny");
    });

    it("no longer maps the Support tickets placeholder", () => {
        expect(resolveRouteAccess("/tickets", ALL, "TENANT")).toBe("unmapped");
    });

    // covers: spec 0011 (every clinical page needs Clinical Management read)
    it("opens every clinical page to Clinical Management read", () => {
        const reader: typeof ALL = ["CLINICAL_MANAGEMENT.read"];
        for (const path of [
            "/clinical",
            "/clinical/incidents/00000000-0000-4000-8000-000000000128",
            "/clinical/ews/pc-128",
            "/clinical/emar/emar-0123",
            "/clinical/biometrics/OX-73042",
            "/clinical/reviews/rev-122",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT"), path).toBe(
                "allow",
            );
            expect(resolveRouteAccess(path, TICKETS_ONLY, "TENANT"), path).toBe(
                "deny",
            );
            expect(resolveRouteAccess(path, ALL, "PLATFORM"), path).toBe(
                "deny",
            );
        }
    });

    // covers: spec 0007 AC-16
    it("gives role create and edit their own configure entries", () => {
        const find = (path: string) =>
            ROUTE_PERMISSIONS.find(r => r.path === path)?.access;
        for (const path of ROLE_PAGES) {
            expect(find(path)).toEqual({
                anyOf: ["ACCESS_MANAGEMENT.configure"],
            });
        }
        const reader: typeof ALL = ["ACCESS_MANAGEMENT.read"];
        const editor: typeof ALL = [
            "ACCESS_MANAGEMENT.read",
            "ACCESS_MANAGEMENT.configure",
        ];
        for (const portal of PORTALS) {
            expect(resolveRouteAccess("/roles", reader, portal)).toBe("allow");
            expect(resolveRouteAccess("/roles/x", reader, portal)).toBe(
                "allow",
            );
            expect(resolveRouteAccess("/roles/new", reader, portal)).toBe(
                "deny",
            );
            expect(resolveRouteAccess("/roles/edit/x", reader, portal)).toBe(
                "deny",
            );
            expect(resolveRouteAccess("/roles/new", editor, portal)).toBe(
                "allow",
            );
            expect(resolveRouteAccess("/roles/edit/x", editor, portal)).toBe(
                "allow",
            );
        }
    });

    // covers: spec 0010 (finance create and edit pages need write)
    it("gives finance create and edit pages their own write entries", () => {
        const find = (path: string) =>
            ROUTE_PERMISSIONS.find(r => r.path === path)?.access;
        for (const path of FINANCE_PAGES) {
            expect(find(path)).toEqual({ anyOf: ["FINANCE.write"] });
        }
        const reader: typeof ALL = ["FINANCE.read"];
        const writer: typeof ALL = ["FINANCE.read", "FINANCE.write"];
        const pages = [
            "/finance/invoices/new",
            "/finance/invoices/edit/inv-1",
            "/finance/deductions/new",
            "/finance/deductions/edit/ded-1",
        ];
        for (const path of pages) {
            expect(resolveRouteAccess(path, reader, "TENANT")).toBe("deny");
            expect(resolveRouteAccess(path, writer, "TENANT")).toBe("allow");
        }
        for (const path of [
            "/finance/invoices/INV-1",
            "/finance/deductions/ded-1",
        ]) {
            expect(resolveRouteAccess(path, reader, "TENANT")).toBe("allow");
        }
    });

    // Your own profile needs no permission (spec 0033 AC-1).
    it("leaves only home and the profile open to any signed in admin", () => {
        const open = ROUTE_PERMISSIONS.filter(r => r.access === "signed-in");
        expect(open.map(r => r.path)).toEqual(["/", "/profile"]);
        for (const portal of PORTALS) {
            expect(resolveRouteAccess("/profile", [], portal)).toBe("allow");
        }
    });

    it("gates every section on a read permission, never write or configure", () => {
        for (const route of SECTIONS) {
            if (route.access === "signed-in") continue;
            const permissions =
                "allOf" in route.access
                    ? route.access.allOf
                    : route.access.anyOf;
            for (const permission of permissions) {
                expect(permission.endsWith(".read"), route.path).toBe(true);
            }
        }
    });

    it("maps each section to its module's read", () => {
        const find = (path: string) =>
            ROUTE_PERMISSIONS.find(r => r.path === path)?.access;
        expect(find("/settings")).toEqual({
            anyOf: ["SYSTEM_CONFIGURATION.read"],
        });
        expect(find("/settings/sessions")).toEqual({
            anyOf: ["ACCESS_MANAGEMENT.read"],
        });
        expect(find("/kyc")).toEqual({ anyOf: ["CARE_STAFF.read"] });
        expect(find("/tenants")).toEqual({
            anyOf: ["TENANT_MANAGEMENT.read"],
        });
    });

    it("gives /settings/sessions its own entry, not the /settings one", () => {
        const perms: typeof ALL = ["ACCESS_MANAGEMENT.read"];
        expect(resolveRouteAccess("/settings/sessions", perms, "TENANT")).toBe(
            "allow",
        );
        expect(resolveRouteAccess("/settings/staff", perms, "TENANT")).toBe(
            "deny",
        );
    });
});

describe("tenant settings access (spec 0009 AC-3, AC-4)", () => {
    const SETTINGS_PATHS = [
        "/roles",
        "/roles/new",
        "/roles/edit/abc",
        "/admins",
        "/settings/sessions",
        "/settings/sessions/abc",
        "/settings/staff",
        "/settings/notifications",
        "/settings",
    ];

    it("lets the built in Tenant Admin open every Settings path", () => {
        const admin = stubAdminUser("anyone@careconnect.test");
        for (const path of SETTINGS_PATHS) {
            expect(
                resolveRouteAccess(path, admin.permissions, admin.portal),
                path,
            ).toBe("allow");
        }
    });

    it("denies a tenant custom role every Settings path", () => {
        const admin = stubAdminUser("finance@careconnect.test");
        for (const path of SETTINGS_PATHS) {
            expect(
                resolveRouteAccess(path, admin.permissions, admin.portal),
                path,
            ).toBe("deny");
        }
    });
});

describe("resolveRouteAccess", () => {
    it("allows a section the admin may view", () => {
        expect(resolveRouteAccess("/kyc", KYC, "TENANT")).toBe("allow");
    });

    it("denies a section the admin may not view", () => {
        expect(resolveRouteAccess("/kyc", TICKETS_ONLY, "TENANT")).toBe("deny");
    });

    it("allows home for any signed in admin, even with no permissions", () => {
        expect(resolveRouteAccess("/", [], "TENANT")).toBe("allow");
    });

    it("returns unmapped for a path with no entry, so the guard fails closed", () => {
        expect(resolveRouteAccess("/scratch", ALL, "TENANT")).toBe("unmapped");
    });

    it("matches deeper pages to their section", () => {
        expect(resolveRouteAccess("/kyc/123", KYC, "TENANT")).toBe("allow");
        expect(
            resolveRouteAccess("/kyc/123/documents", TICKETS_ONLY, "TENANT"),
        ).toBe("deny");
    });

    it("matches only whole segments", () => {
        expect(resolveRouteAccess("/kycx", ALL, "TENANT")).toBe("unmapped");
        expect(resolveRouteAccess("/kyc-archive", ALL, "TENANT")).toBe(
            "unmapped",
        );
    });

    it("never lets / act as a prefix for other paths", () => {
        expect(resolveRouteAccess("/anything", [], "TENANT")).toBe("unmapped");
    });

    it("is case sensitive", () => {
        expect(resolveRouteAccess("/KYC", ALL, "TENANT")).toBe("unmapped");
    });

    it("ignores a trailing slash, but keeps / as home", () => {
        expect(resolveRouteAccess("/kyc/", KYC, "TENANT")).toBe("allow");
        expect(resolveRouteAccess("/", [], "TENANT")).toBe("allow");
    });

    it("drops the query and hash before matching", () => {
        expect(resolveRouteAccess("/kyc?tab=pending", KYC, "TENANT")).toBe(
            "allow",
        );
        expect(resolveRouteAccess("/kyc#top", KYC, "TENANT")).toBe("allow");
        expect(
            resolveRouteAccess("/kyc?x=/roles", TICKETS_ONLY, "TENANT"),
        ).toBe("deny");
    });

    it("decodes the path before matching", () => {
        expect(resolveRouteAccess("/%6Byc", KYC, "TENANT")).toBe("allow");
    });

    it("denies a path that fails to decode", () => {
        expect(resolveRouteAccess("/kyc/%E0%A4%A", ALL, "TENANT")).toBe("deny");
    });

    it("lets a longer entry win over a shorter one", () => {
        // Only one level exists today, so prove it through home: "/kyc" beats "/".
        expect(resolveRouteAccess("/kyc", [], "TENANT")).toBe("deny");
    });

    describe("every stub fixture against every route row", () => {
        for (const email of FIXTURE_EMAILS) {
            it(`${email} is allowed exactly where its permissions satisfy the row`, () => {
                const perms = stubAdminUser(email).permissions;
                for (const portal of PORTALS) {
                    for (const route of ROUTE_PERMISSIONS) {
                        const expected =
                            route.portals.includes(portal) &&
                            (route.access === "signed-in" ||
                                can(perms, route.access))
                                ? "allow"
                                : "deny";
                        expect(
                            resolveRouteAccess(route.path, perms, portal),
                            `${portal} ${route.path}`,
                        ).toBe(expected);
                    }
                }
            });
        }

        it("lets the Platform Owner open /tenants", () => {
            const admin = stubAdminUser("platform@careconnect.test");
            expect(
                resolveRouteAccess("/tenants", admin.permissions, admin.portal),
            ).toBe("allow");
        });

        it("denies the KYC Officer /finance", () => {
            const admin = stubAdminUser("kyc@careconnect.test");
            expect(
                resolveRouteAccess("/finance", admin.permissions, admin.portal),
            ).toBe("deny");
        });

        it("lets Read Only Viewer open / and /kyc but not /roles, /admins or /settings", () => {
            const perms = stubAdminUser(
                "readonly@careconnect.test",
            ).permissions;
            expect(resolveRouteAccess("/", perms, "TENANT")).toBe("allow");
            expect(resolveRouteAccess("/kyc", perms, "TENANT")).toBe("allow");
            expect(resolveRouteAccess("/roles", perms, "TENANT")).toBe("deny");
            expect(resolveRouteAccess("/admins", perms, "TENANT")).toBe("deny");
            expect(resolveRouteAccess("/settings", perms, "TENANT")).toBe(
                "deny",
            );
        });
    });
});

describe("resolvePostSignInPath", () => {
    it("returns next with its query and hash when it is safe and allowed", () => {
        expect(
            resolvePostSignInPath("/kyc?tab=pending#top", KYC, "TENANT"),
        ).toBe("/kyc?tab=pending#top");
    });

    it("sends the admin home when they may not open next", () => {
        expect(resolvePostSignInPath("/kyc", TICKETS_ONLY, "TENANT")).toBe("/");
    });

    it("sends the admin home when next is missing or empty", () => {
        expect(resolvePostSignInPath(null, ALL, "TENANT")).toBe("/");
        expect(resolvePostSignInPath("", ALL, "TENANT")).toBe("/");
    });

    it("rejects a next that does not start with /", () => {
        expect(resolvePostSignInPath("kyc", ALL, "TENANT")).toBe("/");
        expect(
            resolvePostSignInPath("https://evil.example", ALL, "TENANT"),
        ).toBe("/");
        expect(
            resolvePostSignInPath("javascript:alert(1)", ALL, "TENANT"),
        ).toBe("/");
    });

    it("rejects a protocol relative next", () => {
        expect(resolvePostSignInPath("//evil.example", ALL, "TENANT")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("//evil.example/kyc", ALL, "TENANT")).toBe(
            "/",
        );
    });

    it("rejects a next containing a backslash", () => {
        expect(resolvePostSignInPath("/\\evil.example", ALL, "TENANT")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("/kyc\\x", ALL, "TENANT")).toBe("/");
    });

    it("rejects a next with a control character", () => {
        expect(resolvePostSignInPath("/kyc\n", ALL, "TENANT")).toBe("/");
        expect(resolvePostSignInPath("/\t/evil.example", ALL, "TENANT")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("/kyc\u0000", ALL, "TENANT")).toBe("/");
        expect(resolvePostSignInPath("/kyc\u007f", ALL, "TENANT")).toBe("/");
    });

    it("never loops back to the sign in page", () => {
        expect(resolvePostSignInPath("/sign-in", ALL, "TENANT")).toBe("/");
        expect(resolvePostSignInPath("/sign-in?next=/kyc", ALL, "TENANT")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("/sign-in/extra", ALL, "TENANT")).toBe(
            "/",
        );
    });

    it("still checks access after the path is resolved", () => {
        expect(resolvePostSignInPath("/kyc/../roles", KYC, "TENANT")).toBe("/");
    });

    it("rejects a next whose path fails to decode", () => {
        expect(resolvePostSignInPath("/kyc/%E0%A4%A", ALL, "TENANT")).toBe("/");
    });

    it("rejects an unmapped next", () => {
        expect(resolvePostSignInPath("/scratch", ALL, "TENANT")).toBe("/");
    });

    it("accepts home itself", () => {
        expect(resolvePostSignInPath("/", [], "TENANT")).toBe("/");
        expect(resolvePostSignInPath("/?welcome=1", [], "TENANT")).toBe(
            "/?welcome=1",
        );
    });

    describe("portals (spec 0004 AC-4)", () => {
        it("keeps a Tenant Super Admin out of every Platform section", () => {
            for (const path of [
                "/tenants",
                "/plans",
                "/billing",
                "/renewals",
                "/monitoring",
                "/escalations",
            ]) {
                expect(resolveRouteAccess(path, ALL, "TENANT"), path).toBe(
                    "deny",
                );
                expect(resolveRouteAccess(path, ALL, "PLATFORM"), path).toBe(
                    "allow",
                );
            }
        });

        it("keeps a Platform Super Admin out of tenant only sections", () => {
            expect(resolveRouteAccess("/kyc", ALL, "PLATFORM")).toBe("deny");
            expect(resolveRouteAccess("/finance/123", ALL, "PLATFORM")).toBe(
                "deny",
            );
        });

        it("opens home and the shared settings sections in both portals", () => {
            for (const portal of PORTALS) {
                expect(resolveRouteAccess("/", [], portal)).toBe("allow");
                for (const path of [
                    "/roles",
                    "/admins",
                    "/settings",
                    "/settings/staff",
                ]) {
                    expect(resolveRouteAccess(path, ALL, portal), path).toBe(
                        "allow",
                    );
                }
            }
        });

        it("sends a safe next from the other portal home", () => {
            expect(resolvePostSignInPath("/tenants", ALL, "TENANT")).toBe("/");
            expect(resolvePostSignInPath("/tenants", ALL, "PLATFORM")).toBe(
                "/tenants",
            );
        });
    });
});

// covers: spec 0002 AC-16 (redirects follow the portal)
describe("sign in routes by portal", () => {
    it("names each portal's sign in route", () => {
        expect(signInPathFor("TENANT")).toBe("/sign-in");
        expect(signInPathFor("PLATFORM")).toBe("/platform/sign-in");
    });

    it("sends platform only sections, nested paths included, to platform sign in", () => {
        expect(signInPathForRoute("/tenants")).toBe("/platform/sign-in");
        expect(signInPathForRoute("/tenants/abc")).toBe("/platform/sign-in");
        expect(signInPathForRoute("/billing")).toBe("/platform/sign-in");
        expect(signInPathForRoute("/monitoring?x=1")).toBe("/platform/sign-in");
    });

    it("sends every other path to organisation sign in", () => {
        expect(signInPathForRoute("/kyc")).toBe("/sign-in");
        expect(signInPathForRoute("/")).toBe("/sign-in");
        expect(signInPathForRoute("/nowhere")).toBe("/sign-in");
        expect(signInPathForRoute("/%E0%A4%A")).toBe("/sign-in");
    });

    it("knows both sign in routes and paths under them", () => {
        expect(isSignInPath("/sign-in")).toBe(true);
        expect(isSignInPath("/platform/sign-in")).toBe(true);
        expect(isSignInPath("/platform/sign-in/extra")).toBe(true);
        expect(isSignInPath("/platform")).toBe(false);
        expect(isSignInPath("/kyc")).toBe(false);
    });

    it("never lands on either sign in route as next", () => {
        expect(resolvePostSignInPath("/platform/sign-in", [], "PLATFORM")).toBe(
            "/",
        );
        expect(
            resolvePostSignInPath("/platform/sign-in/x?y=1", [], "PLATFORM"),
        ).toBe("/");
    });
});

describe("the visits pages (spec 0017 AC-1)", () => {
    it.each(["/visits", "/visits/some-id", "/visits/map"])(
        "opens %s only to a tenant admin who may read visits",
        path => {
            const read = ["VISITS_OPERATIONS.read"] as const;
            expect(resolveRouteAccess(path, read, "TENANT")).toBe("allow");
            expect(resolveRouteAccess(path, TICKETS_ONLY, "TENANT")).toBe(
                "deny",
            );
            expect(resolveRouteAccess(path, ALL, "PLATFORM")).toBe("deny");
        },
    );
});
