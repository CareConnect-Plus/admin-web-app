import { afterEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { rolesApi } from "@/features/roles/api/rolesApi";
import type { RoleInput, RoleStatus } from "@/features/roles/types";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0007 AC-20 (the mock roles group answers every endpoint in the
// API surface, with the backend's rules). The create, status and delete rules
// already sit in rolesQueries.test.ts; this file covers the rest.

const PLATFORM_OWNER = "20000000-0000-4000-8000-000000000001";
const OPERATIONS_ADMIN = "20000000-0000-4000-8000-000000000002";
const BILLING_ANALYST = "20000000-0000-4000-8000-000000000005";
const UNKNOWN = "20000000-0000-4000-8000-999999999999";
const TENANT_ADMIN = "anyone@careconnect.test";

async function signInAs(email: string) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

const billingUpdate: RoleInput = {
    name: "Billing Analyst",
    description: "Reviews invoices only.",
    status: "ACTIVE",
    permissions: [
        {
            module: "PLATFORM_MONITORING",
            read: true,
            write: false,
            configure: false,
        },
    ],
} as RoleInput;

afterEach(() => {
    store.dispatch(logout());
});

describe("mock roles: who may call", () => {
    it("answers 401 UNAUTHORIZED when the request has no bearer token", async () => {
        const response = await fetch(apiUrl("/api/v1/admin/sys/roles"));

        expect(response.status).toBe(401);
        expect(await response.json()).toMatchObject({ error: "UNAUTHORIZED" });
    });

    it("answers 401 for a token the mock did not sign", async () => {
        const response = await fetch(
            apiUrl("/api/v1/admin/sys/roles/summary"),
            {
                headers: { Authorization: "Bearer forged.token.value" },
            },
        );

        expect(response.status).toBe(401);
    });

    it("answers 403 to a tenant custom role on every roles read", async () => {
        await signInAs("kyc@careconnect.test");

        for (const call of [
            () => rolesApi.list(),
            () => rolesApi.summary(),
            () => rolesApi.modules(),
        ]) {
            await expect(call()).rejects.toMatchObject({
                status: 403,
                code: "PERMISSION_DENIED",
            });
        }
    });

    it("lets a reader read but refuses every write without configure", async () => {
        await signInAs("viewer@careconnect.test");

        await expect(rolesApi.list()).resolves.toBeDefined();
        for (const call of [
            () => rolesApi.create(billingUpdate),
            () => rolesApi.update(BILLING_ANALYST, billingUpdate),
            () => rolesApi.updateStatus(BILLING_ANALYST, "INACTIVE"),
            () => rolesApi.remove(BILLING_ANALYST),
        ]) {
            await expect(call()).rejects.toMatchObject({
                status: 403,
                code: "PERMISSION_DENIED",
            });
        }
    });

    it("refuses a write without configure", async () => {
        await signInAs("auditor@careconnect.test");

        await expect(rolesApi.list()).resolves.toBeDefined();
        await expect(
            rolesApi.update(BILLING_ANALYST, billingUpdate),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
    });

    it("gates detail and users reads on access read, before the 404 (AC-11)", async () => {
        await signInAs("finance@careconnect.test");

        await expect(
            rolesApi.detail("20000000-0000-4000-8000-000000000099"),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
        await expect(
            rolesApi.users("20000000-0000-4000-8000-000000000099"),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
    });

    it("checks the permission before validation and before the 404 (AC-11)", async () => {
        await signInAs("viewer@careconnect.test");

        await expect(
            rolesApi.create({
                ...billingUpdate,
                name: "",
            } as unknown as RoleInput),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
        await expect(
            rolesApi.update(UNKNOWN, billingUpdate),
        ).rejects.toMatchObject({
            status: 403,
            code: "PERMISSION_DENIED",
        });
    });
});

describe("mock roles: GET /roles/summary", () => {
    it("counts the platform roles, their holders and the active ones", async () => {
        await signInAs("platform@careconnect.test");

        expect(await rolesApi.summary()).toEqual({
            totalRoles: 6,
            assignedUsers: 11,
            activeRoles: 5,
        });
    });

    it("follows a status change in the store", async () => {
        await signInAs("platform@careconnect.test");
        await rolesApi.updateStatus(BILLING_ANALYST, "INACTIVE");

        expect((await rolesApi.summary()).activeRoles).toBe(4);
    });

    it("counts the tenant roles for a tenant admin", async () => {
        await signInAs(TENANT_ADMIN);

        const summary = await rolesApi.summary();

        expect(summary.totalRoles).toBe(getMockStore().roles.TENANT.length);
    });
});

describe("mock roles: GET /roles/modules", () => {
    it("lists the 6 platform modules in order", async () => {
        await signInAs("platform@careconnect.test");

        const modules = await rolesApi.modules();

        expect(modules).toHaveLength(6);
        expect(modules[0]).toEqual({
            key: "TENANT_MANAGEMENT",
            label: "Tenant Management",
        });
    });

    it("lists the 11 tenant modules for a tenant admin", async () => {
        await signInAs(TENANT_ADMIN);

        expect(await rolesApi.modules()).toHaveLength(11);
    });
});

describe("mock roles: GET /roles", () => {
    it("filters by status", async () => {
        await signInAs("platform@careconnect.test");

        const page = await rolesApi.list({ status: "INACTIVE" });

        expect(page.items.map(role => role.name)).toEqual(["Support Admin"]);
    });

    it("matches the search against the description too, ignoring case", async () => {
        await signInAs("platform@careconnect.test");

        const page = await rolesApi.list({ search: "  TICKETS " });

        expect(page.items.map(role => role.name)).toEqual(["Support Admin"]);
    });

    it("pages from 0 and reports the totals", async () => {
        await signInAs("platform@careconnect.test");

        const page = await rolesApi.list({ page: 1, size: 4 });

        expect(page).toMatchObject({
            page: 1,
            size: 4,
            totalItems: 6,
            totalPages: 2,
        });
        expect(page.items.map(role => role.name)).toEqual([
            "Billing Analyst",
            "Access Admin",
        ]);
    });

    it("returns no items past the last page, with the true totals", async () => {
        await signInAs("platform@careconnect.test");

        const page = await rolesApi.list({ page: 9, size: 9 });

        expect(page.items).toEqual([]);
        expect(page.totalPages).toBe(1);
    });

    it("sends cards, never the permission matrix", async () => {
        await signInAs("platform@careconnect.test");

        const [card] = (await rolesApi.list()).items;

        expect(card).not.toHaveProperty("permissions");
        expect(card).toHaveProperty("adminsAssigned");
    });
});

describe("mock roles: GET /roles/{id} and /users", () => {
    it("returns the role with its matrix", async () => {
        await signInAs("platform@careconnect.test");

        const role = await rolesApi.detail(OPERATIONS_ADMIN);

        expect(role.name).toBe("Operations Admin");
        expect(role.permissions.length).toBeGreaterThan(0);
    });

    it("says ROLE_NOT_FOUND for an unknown id", async () => {
        await signInAs("platform@careconnect.test");

        await expect(rolesApi.detail(UNKNOWN)).rejects.toMatchObject({
            status: 404,
            code: "ROLE_NOT_FOUND",
        });
    });

    it("does not serve a tenant role on the platform prefix", async () => {
        await signInAs("platform@careconnect.test");
        const tenantRole = getMockStore().roles.TENANT[0].id;

        await expect(rolesApi.detail(tenantRole)).rejects.toMatchObject({
            status: 404,
        });
    });

    it("lists every holder, matching the role's count", async () => {
        await signInAs("platform@careconnect.test");

        const users = await rolesApi.users(OPERATIONS_ADMIN);

        expect(users).toHaveLength(4);
    });

    it("lists no holders for a role nobody holds", async () => {
        await signInAs("platform@careconnect.test");

        expect(await rolesApi.users(BILLING_ANALYST)).toEqual([]);
    });

    it("says ROLE_NOT_FOUND for the users of an unknown role", async () => {
        await signInAs("platform@careconnect.test");

        await expect(rolesApi.users(UNKNOWN)).rejects.toMatchObject({
            status: 404,
            code: "ROLE_NOT_FOUND",
        });
    });
});

describe("mock roles: PUT /roles/{id}", () => {
    it("replaces the whole matrix and stamps the caller as the editor", async () => {
        await signInAs("platform@careconnect.test");

        const updated = await rolesApi.update(BILLING_ANALYST, billingUpdate);

        expect(updated.description).toBe("Reviews invoices only.");
        expect(updated.permissions).toEqual([
            {
                module: "PLATFORM_MONITORING",
                label: "Platform Monitoring",
                read: true,
                write: false,
                configure: false,
            },
        ]);
        expect(updated.lastModifiedBy).toEqual({
            name: "Stub Platform Owner",
            email: "platform@careconnect.test",
        });
        expect((await rolesApi.detail(BILLING_ANALYST)).permissions).toEqual(
            updated.permissions,
        );
    });

    it("lets a role keep its own name", async () => {
        await signInAs("platform@careconnect.test");

        await expect(
            rolesApi.update(BILLING_ANALYST, {
                ...billingUpdate,
                name: "billing analyst",
            }),
        ).resolves.toMatchObject({ name: "billing analyst" });
    });

    it("refuses another role's name with ROLE_NAME_TAKEN", async () => {
        await signInAs("platform@careconnect.test");

        await expect(
            rolesApi.update(BILLING_ANALYST, {
                ...billingUpdate,
                name: "Support Lead",
            }),
        ).rejects.toMatchObject({ status: 409, code: "ROLE_NAME_TAKEN" });
    });

    it("refuses a built in role with SYSTEM_ROLE_LOCKED and leaves it alone", async () => {
        await signInAs("platform@careconnect.test");
        const before = await rolesApi.detail(PLATFORM_OWNER);

        await expect(
            rolesApi.update(PLATFORM_OWNER, billingUpdate),
        ).rejects.toMatchObject({ status: 409, code: "SYSTEM_ROLE_LOCKED" });
        expect(await rolesApi.detail(PLATFORM_OWNER)).toEqual(before);
    });

    it("applies the same field rules as create", async () => {
        await signInAs("platform@careconnect.test");

        await expect(
            rolesApi.update(BILLING_ANALYST, { ...billingUpdate, name: "A" }),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_NAME" });
        await expect(
            rolesApi.update(BILLING_ANALYST, {
                ...billingUpdate,
                description: "x".repeat(501),
            }),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_DESCRIPTION" });
    });

    it("says ROLE_NOT_FOUND for an unknown id", async () => {
        await signInAs("platform@careconnect.test");

        await expect(
            rolesApi.update(UNKNOWN, billingUpdate),
        ).rejects.toMatchObject({ status: 404, code: "ROLE_NOT_FOUND" });
    });
});

describe("mock roles: PATCH /roles/{id}/status", () => {
    it("refuses a status other than ACTIVE or INACTIVE", async () => {
        await signInAs("platform@careconnect.test");

        await expect(
            rolesApi.updateStatus(BILLING_ANALYST, "PAUSED" as RoleStatus),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_STATUS" });
    });

    it("says ROLE_NOT_FOUND for an unknown id", async () => {
        await signInAs("platform@careconnect.test");

        await expect(
            rolesApi.updateStatus(UNKNOWN, "INACTIVE"),
        ).rejects.toMatchObject({ status: 404, code: "ROLE_NOT_FOUND" });
    });
});
