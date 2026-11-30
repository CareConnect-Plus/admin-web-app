import { describe, expect, it } from "vitest";

import type { AdminRole } from "@/features/auth/types";

import { can } from "./can";
import { DEFAULT_ROLE_PERMISSIONS } from "./catalog";
import {
    ROUTE_PERMISSIONS,
    resolvePostSignInPath,
    resolveRouteAccess,
} from "./routes";

// covers: AC-6 (route map and path normalising), AC-9 (safe next), AC-13 (home always open), AC-16 (every role by every route)

const ALL = DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN;
const KYC = DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER;
const SUPPORT = DEFAULT_ROLE_PERMISSIONS.SUPPORT_AGENT;

describe("ROUTE_PERMISSIONS", () => {
    it("lists the 22 planned section roots once each", () => {
        const paths = ROUTE_PERMISSIONS.map(r => r.path);
        expect(paths).toHaveLength(22);
        expect(new Set(paths).size).toBe(22);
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
        expect(resolveRouteAccess("/kyc", KYC)).toBe("allow");
    });

    it("denies a section the admin may not view", () => {
        expect(resolveRouteAccess("/kyc", SUPPORT)).toBe("deny");
    });

    it("allows home for any signed in admin, even with no permissions", () => {
        expect(resolveRouteAccess("/", [])).toBe("allow");
    });

    it("returns unmapped for a path with no entry, so the guard fails closed", () => {
        expect(resolveRouteAccess("/scratch", ALL)).toBe("unmapped");
    });

    it("matches deeper pages to their section", () => {
        expect(resolveRouteAccess("/kyc/123", KYC)).toBe("allow");
        expect(resolveRouteAccess("/kyc/123/documents", SUPPORT)).toBe("deny");
    });

    it("matches only whole segments", () => {
        expect(resolveRouteAccess("/kycx", ALL)).toBe("unmapped");
        expect(resolveRouteAccess("/kyc-archive", ALL)).toBe("unmapped");
    });

    it("never lets / act as a prefix for other paths", () => {
        expect(resolveRouteAccess("/anything", [])).toBe("unmapped");
    });

    it("is case sensitive", () => {
        expect(resolveRouteAccess("/KYC", ALL)).toBe("unmapped");
    });

    it("ignores a trailing slash, but keeps / as home", () => {
        expect(resolveRouteAccess("/kyc/", KYC)).toBe("allow");
        expect(resolveRouteAccess("/", [])).toBe("allow");
    });

    it("drops the query and hash before matching", () => {
        expect(resolveRouteAccess("/kyc?tab=pending", KYC)).toBe("allow");
        expect(resolveRouteAccess("/kyc#top", KYC)).toBe("allow");
        expect(resolveRouteAccess("/kyc?x=/roles", SUPPORT)).toBe("deny");
    });

    it("decodes the path before matching", () => {
        expect(resolveRouteAccess("/%6Byc", KYC)).toBe("allow");
    });

    it("denies a path that fails to decode", () => {
        expect(resolveRouteAccess("/kyc/%E0%A4%A", ALL)).toBe("deny");
    });

    it("lets a longer entry win over a shorter one", () => {
        // Only one level exists today, so prove it through home: "/kyc" beats "/".
        expect(resolveRouteAccess("/kyc", [])).toBe("deny");
    });

    describe("every role against every route row", () => {
        const roles = Object.keys(DEFAULT_ROLE_PERMISSIONS) as AdminRole[];
        for (const role of roles) {
            it(`${role} is allowed exactly where its defaults satisfy the row`, () => {
                const perms = DEFAULT_ROLE_PERMISSIONS[role];
                for (const route of ROUTE_PERMISSIONS) {
                    const expected =
                        route.access === "signed-in" || can(perms, route.access)
                            ? "allow"
                            : "deny";
                    expect(
                        resolveRouteAccess(route.path, perms),
                        route.path,
                    ).toBe(expected);
                }
            });
        }

        it("lets Read Only Viewer open / and /kyc but not /roles, /admins or /settings", () => {
            const perms = DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER;
            expect(resolveRouteAccess("/", perms)).toBe("allow");
            expect(resolveRouteAccess("/kyc", perms)).toBe("allow");
            expect(resolveRouteAccess("/roles", perms)).toBe("deny");
            expect(resolveRouteAccess("/admins", perms)).toBe("deny");
            expect(resolveRouteAccess("/settings", perms)).toBe("deny");
        });
    });
});

describe("resolvePostSignInPath", () => {
    it("returns next with its query and hash when it is safe and allowed", () => {
        expect(resolvePostSignInPath("/kyc?tab=pending#top", KYC)).toBe(
            "/kyc?tab=pending#top",
        );
    });

    it("sends the admin home when they may not open next", () => {
        expect(resolvePostSignInPath("/kyc", SUPPORT)).toBe("/");
    });

    it("sends the admin home when next is missing or empty", () => {
        expect(resolvePostSignInPath(null, ALL)).toBe("/");
        expect(resolvePostSignInPath("", ALL)).toBe("/");
    });

    it("rejects a next that does not start with /", () => {
        expect(resolvePostSignInPath("kyc", ALL)).toBe("/");
        expect(resolvePostSignInPath("https://evil.example", ALL)).toBe("/");
        expect(resolvePostSignInPath("javascript:alert(1)", ALL)).toBe("/");
    });

    it("rejects a protocol relative next", () => {
        expect(resolvePostSignInPath("//evil.example", ALL)).toBe("/");
        expect(resolvePostSignInPath("//evil.example/kyc", ALL)).toBe("/");
    });

    it("rejects a next containing a backslash", () => {
        expect(resolvePostSignInPath("/\\evil.example", ALL)).toBe("/");
        expect(resolvePostSignInPath("/kyc\\x", ALL)).toBe("/");
    });

    it("rejects a next with a control character", () => {
        expect(resolvePostSignInPath("/kyc\n", ALL)).toBe("/");
        expect(resolvePostSignInPath("/\t/evil.example", ALL)).toBe("/");
        expect(resolvePostSignInPath("/kyc\u0000", ALL)).toBe("/");
        expect(resolvePostSignInPath("/kyc\u007f", ALL)).toBe("/");
    });

    it("never loops back to the sign in page", () => {
        expect(resolvePostSignInPath("/sign-in", ALL)).toBe("/");
        expect(resolvePostSignInPath("/sign-in?next=/kyc", ALL)).toBe("/");
        expect(resolvePostSignInPath("/sign-in/extra", ALL)).toBe("/");
    });

    it("still checks access after the path is resolved", () => {
        expect(resolvePostSignInPath("/kyc/../roles", KYC)).toBe("/");
    });

    it("rejects a next whose path fails to decode", () => {
        expect(resolvePostSignInPath("/kyc/%E0%A4%A", ALL)).toBe("/");
    });

    it("rejects an unmapped next", () => {
        expect(resolvePostSignInPath("/scratch", ALL)).toBe("/");
    });

    it("accepts home itself", () => {
        expect(resolvePostSignInPath("/", [])).toBe("/");
        expect(resolvePostSignInPath("/?welcome=1", [])).toBe("/?welcome=1");
    });
});
