import { describe, expect, it } from "vitest";

import type { AdminPortal, AdminRole } from "@/features/auth/types";

import { can } from "./can";
import { DEFAULT_ROLE_PERMISSIONS } from "./catalog";
import {
    ROUTE_PERMISSIONS,
    resolvePostSignInPath,
    resolveRouteAccess,
} from "./routes";

// covers: AC-6 (route map and path normalising), AC-9 (safe next), AC-13 (home always open), AC-16 (every role by every route); spec 0004 AC-4 (portal scoping)

const ALL = DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN;
const KYC = DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER;
const SUPPORT = DEFAULT_ROLE_PERMISSIONS.SUPPORT_AGENT;
const PORTALS: readonly AdminPortal[] = ["tenant", "platform"];

describe("ROUTE_PERMISSIONS", () => {
    it("lists the 26 planned section roots once each", () => {
        const paths = ROUTE_PERMISSIONS.map(r => r.path);
        expect(paths).toHaveLength(26);
        expect(new Set(paths).size).toBe(26);
    });

    it("leaves only home open to any signed in admin", () => {
        const open = ROUTE_PERMISSIONS.filter(r => r.access === "signed-in");
        expect(open.map(r => r.path)).toEqual(["/"]);
    });

    it("gates every section on a view permission, never a write one", () => {
        for (const route of ROUTE_PERMISSIONS) {
            if (route.access === "signed-in") continue;
            for (const permission of route.access.anyOf) {
                expect(permission.endsWith(".view"), route.path).toBe(true);
            }
        }
    });

    it("maps /settings to config.view and /kyc to kyc.view", () => {
        const find = (path: string) =>
            ROUTE_PERMISSIONS.find(r => r.path === path)?.access;
        expect(find("/settings")).toEqual({ anyOf: ["config.view"] });
        expect(find("/kyc")).toEqual({ anyOf: ["kyc.view"] });
    });
});

describe("resolveRouteAccess", () => {
    it("allows a section the admin may view", () => {
        expect(resolveRouteAccess("/kyc", KYC, "tenant")).toBe("allow");
    });

    it("denies a section the admin may not view", () => {
        expect(resolveRouteAccess("/kyc", SUPPORT, "tenant")).toBe("deny");
    });

    it("allows home for any signed in admin, even with no permissions", () => {
        expect(resolveRouteAccess("/", [], "tenant")).toBe("allow");
    });

    it("returns unmapped for a path with no entry, so the guard fails closed", () => {
        expect(resolveRouteAccess("/scratch", ALL, "tenant")).toBe("unmapped");
    });

    it("matches deeper pages to their section", () => {
        expect(resolveRouteAccess("/kyc/123", KYC, "tenant")).toBe("allow");
        expect(
            resolveRouteAccess("/kyc/123/documents", SUPPORT, "tenant"),
        ).toBe("deny");
    });

    it("matches only whole segments", () => {
        expect(resolveRouteAccess("/kycx", ALL, "tenant")).toBe("unmapped");
        expect(resolveRouteAccess("/kyc-archive", ALL, "tenant")).toBe(
            "unmapped",
        );
    });

    it("never lets / act as a prefix for other paths", () => {
        expect(resolveRouteAccess("/anything", [], "tenant")).toBe("unmapped");
    });

    it("is case sensitive", () => {
        expect(resolveRouteAccess("/KYC", ALL, "tenant")).toBe("unmapped");
    });

    it("ignores a trailing slash, but keeps / as home", () => {
        expect(resolveRouteAccess("/kyc/", KYC, "tenant")).toBe("allow");
        expect(resolveRouteAccess("/", [], "tenant")).toBe("allow");
    });

    it("drops the query and hash before matching", () => {
        expect(resolveRouteAccess("/kyc?tab=pending", KYC, "tenant")).toBe(
            "allow",
        );
        expect(resolveRouteAccess("/kyc#top", KYC, "tenant")).toBe("allow");
        expect(resolveRouteAccess("/kyc?x=/roles", SUPPORT, "tenant")).toBe(
            "deny",
        );
    });

    it("decodes the path before matching", () => {
        expect(resolveRouteAccess("/%6Byc", KYC, "tenant")).toBe("allow");
    });

    it("denies a path that fails to decode", () => {
        expect(resolveRouteAccess("/kyc/%E0%A4%A", ALL, "tenant")).toBe("deny");
    });

    it("lets a longer entry win over a shorter one", () => {
        // Only one level exists today, so prove it through home: "/kyc" beats "/".
        expect(resolveRouteAccess("/kyc", [], "tenant")).toBe("deny");
    });

    describe("every role against every route row", () => {
        const roles = Object.keys(DEFAULT_ROLE_PERMISSIONS) as AdminRole[];
        for (const role of roles) {
            it(`${role} is allowed exactly where its defaults satisfy the row`, () => {
                const perms = DEFAULT_ROLE_PERMISSIONS[role];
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

        it("lets Read Only Viewer open / and /kyc but not /roles, /admins or /settings", () => {
            const perms = DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER;
            expect(resolveRouteAccess("/", perms, "tenant")).toBe("allow");
            expect(resolveRouteAccess("/kyc", perms, "tenant")).toBe("allow");
            expect(resolveRouteAccess("/roles", perms, "tenant")).toBe("deny");
            expect(resolveRouteAccess("/admins", perms, "tenant")).toBe("deny");
            expect(resolveRouteAccess("/settings", perms, "tenant")).toBe(
                "deny",
            );
        });
    });
});

describe("resolvePostSignInPath", () => {
    it("returns next with its query and hash when it is safe and allowed", () => {
        expect(
            resolvePostSignInPath("/kyc?tab=pending#top", KYC, "tenant"),
        ).toBe("/kyc?tab=pending#top");
    });

    it("sends the admin home when they may not open next", () => {
        expect(resolvePostSignInPath("/kyc", SUPPORT, "tenant")).toBe("/");
    });

    it("sends the admin home when next is missing or empty", () => {
        expect(resolvePostSignInPath(null, ALL, "tenant")).toBe("/");
        expect(resolvePostSignInPath("", ALL, "tenant")).toBe("/");
    });

    it("rejects a next that does not start with /", () => {
        expect(resolvePostSignInPath("kyc", ALL, "tenant")).toBe("/");
        expect(
            resolvePostSignInPath("https://evil.example", ALL, "tenant"),
        ).toBe("/");
        expect(
            resolvePostSignInPath("javascript:alert(1)", ALL, "tenant"),
        ).toBe("/");
    });

    it("rejects a protocol relative next", () => {
        expect(resolvePostSignInPath("//evil.example", ALL, "tenant")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("//evil.example/kyc", ALL, "tenant")).toBe(
            "/",
        );
    });

    it("rejects a next containing a backslash", () => {
        expect(resolvePostSignInPath("/\\evil.example", ALL, "tenant")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("/kyc\\x", ALL, "tenant")).toBe("/");
    });

    it("rejects a next with a control character", () => {
        expect(resolvePostSignInPath("/kyc\n", ALL, "tenant")).toBe("/");
        expect(resolvePostSignInPath("/\t/evil.example", ALL, "tenant")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("/kyc\u0000", ALL, "tenant")).toBe("/");
        expect(resolvePostSignInPath("/kyc\u007f", ALL, "tenant")).toBe("/");
    });

    it("never loops back to the sign in page", () => {
        expect(resolvePostSignInPath("/sign-in", ALL, "tenant")).toBe("/");
        expect(resolvePostSignInPath("/sign-in?next=/kyc", ALL, "tenant")).toBe(
            "/",
        );
        expect(resolvePostSignInPath("/sign-in/extra", ALL, "tenant")).toBe(
            "/",
        );
    });

    it("still checks access after the path is resolved", () => {
        expect(resolvePostSignInPath("/kyc/../roles", KYC, "tenant")).toBe("/");
    });

    it("rejects a next whose path fails to decode", () => {
        expect(resolvePostSignInPath("/kyc/%E0%A4%A", ALL, "tenant")).toBe("/");
    });

    it("rejects an unmapped next", () => {
        expect(resolvePostSignInPath("/scratch", ALL, "tenant")).toBe("/");
    });

    it("accepts home itself", () => {
        expect(resolvePostSignInPath("/", [], "tenant")).toBe("/");
        expect(resolvePostSignInPath("/?welcome=1", [], "tenant")).toBe(
            "/?welcome=1",
        );
    });

    describe("portals (spec 0004 AC-4)", () => {
        it("keeps a Tenant Super Admin out of every Platform section", () => {
            for (const path of [
                "/tenants",
                "/billing",
                "/monitoring",
                "/escalations",
            ]) {
                expect(resolveRouteAccess(path, ALL, "tenant"), path).toBe(
                    "deny",
                );
                expect(resolveRouteAccess(path, ALL, "platform"), path).toBe(
                    "allow",
                );
            }
        });

        it("keeps a Platform Super Admin out of tenant only sections", () => {
            expect(resolveRouteAccess("/kyc", ALL, "platform")).toBe("deny");
            expect(resolveRouteAccess("/finance/123", ALL, "platform")).toBe(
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
            expect(resolvePostSignInPath("/tenants", ALL, "tenant")).toBe("/");
            expect(resolvePostSignInPath("/tenants", ALL, "platform")).toBe(
                "/tenants",
            );
        });
    });
});
