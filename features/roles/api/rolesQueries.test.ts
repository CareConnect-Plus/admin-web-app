import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import {
    rolesKeys,
    rolesMutations,
    rolesQueries,
} from "@/features/roles/api/rolesQueries";
import type { RoleInput, RoleStatus } from "@/features/roles/types";
import { setSession } from "@/lib/api/session";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0006 AC-13 (query keys rooted per area, mutation invalidates),
// AC-14 (portal prefix), AC-18 (writes land in the mock store); spec 0007
// AC-8 and AC-20 (the create mock's field and module rules), AC-13 and AC-14
// (the status and delete mutations, their cache work and mock rules)

async function signInAs(email: string) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

function createRole(queryClient: QueryClient, input: RoleInput) {
    const observer = new MutationObserver(
        queryClient,
        rolesMutations.create(queryClient),
    );
    return observer.mutate(input);
}

const input: RoleInput = {
    name: "Night Shift Lead",
    description: "Covers the night rota.",
    status: "ACTIVE",
    permissions: [
        {
            module: "VISITS_OPERATIONS",
            read: true,
            write: true,
            configure: false,
        },
    ],
} as RoleInput;

/** The same role on the platform portal, whose modules differ. */
const platformInput: RoleInput = {
    ...input,
    permissions: [
        {
            module: "TENANT_MANAGEMENT",
            read: true,
            write: true,
            configure: false,
        },
    ],
};

afterEach(() => {
    store.dispatch(logout());
});

describe("rolesKeys", () => {
    it("roots every roles key at ['roles']", () => {
        expect(rolesKeys.list({ page: 1 }).slice(0, 1)).toEqual(["roles"]);
        expect(rolesKeys.lists()).toEqual(["roles", "list"]);
    });
});

describe("rolesQueries.list", () => {
    it("lists the PLATFORM roles for a platform admin", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        const page = await queryClient.fetchQuery(rolesQueries.list());

        expect(page.items.map(role => role.name)).toEqual([
            "Platform Owner",
            "Operations Admin",
            "Support Admin",
            "Support Lead",
            "Billing Analyst",
            "Access Admin",
        ]);
    });

    it("lists the TENANT roles for a tenant admin", async () => {
        await signInAs("anyone@careconnect.test");
        const queryClient = createTestQueryClient();

        const page = await queryClient.fetchQuery(rolesQueries.list());

        expect(page.items.map(role => role.name)).toContain("KYC Officer");
        expect(page.items.map(role => role.name)).not.toContain(
            "Platform Owner",
        );
    });

    it("passes search and page size through as query params", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        const page = await queryClient.fetchQuery(
            rolesQueries.list({ search: "lead", size: 1 }),
        );

        expect(page).toMatchObject({ totalItems: 1, size: 1, totalPages: 1 });
        expect(page.items[0].name).toBe("Support Lead");
    });
});

describe("rolesMutations.create", () => {
    it("adds the role to the mock store, invalidates ['roles'], and the next list shows it", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();
        await queryClient.fetchQuery(rolesQueries.list());

        const created = await createRole(queryClient, platformInput);

        expect(created).toMatchObject({
            name: "Night Shift Lead",
            isSystem: false,
            lastModifiedBy: { email: "platform@careconnect.test" },
        });
        expect(created.permissions[0]).toMatchObject({
            module: "TENANT_MANAGEMENT",
            write: true,
        });
        expect(getMockStore().roles.PLATFORM.map(role => role.name)).toContain(
            "Night Shift Lead",
        );
        expect(
            queryClient.getQueryState(rolesKeys.list({}))?.isInvalidated,
        ).toBe(true);
        const next = await queryClient.fetchQuery(rolesQueries.list());
        expect(next.items.map(role => role.name)).toContain("Night Shift Lead");
    });

    it("writes to the tenant store for a tenant admin", async () => {
        await signInAs("anyone@careconnect.test");
        const queryClient = createTestQueryClient();

        await createRole(queryClient, input);

        expect(getMockStore().roles.TENANT.map(role => role.name)).toContain(
            "Night Shift Lead",
        );
        expect(
            getMockStore().roles.PLATFORM.map(role => role.name),
        ).not.toContain("Night Shift Lead");
    });

    it("refuses a name already taken in the portal, in any case", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            createRole(queryClient, { ...platformInput, name: "support lead" }),
        ).rejects.toMatchObject({ status: 409, code: "ROLE_NAME_TAKEN" });
    });

    it("refuses an empty name", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            createRole(queryClient, { ...platformInput, name: "   " }),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_NAME" });
    });

    it("refuses an empty description", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            createRole(queryClient, { ...platformInput, description: " " }),
        ).rejects.toMatchObject({ status: 400, code: "INVALID_DESCRIPTION" });
    });

    it("refuses a module the portal does not list", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(createRole(queryClient, input)).rejects.toMatchObject({
            status: 400,
            code: "INVALID_MODULE",
        });
    });

    it("resets the mock store between tests", () => {
        expect(
            getMockStore().roles.PLATFORM.map(role => role.name),
        ).not.toContain("Night Shift Lead");
    });
});

describe("mock roles handlers", () => {
    it("refuses a call on the other portal's prefix with PERMISSION_DENIED", async () => {
        await signInAs("kyc@careconnect.test");
        // The Redux portal says PLATFORM, but the token belongs to a tenant admin.
        store.dispatch(login(stubAdminUser("platform@careconnect.test")));
        const queryClient = createTestQueryClient();

        await expect(
            queryClient.fetchQuery(rolesQueries.list()),
        ).rejects.toMatchObject({ status: 403, code: "PERMISSION_DENIED" });
    });
});

const OPERATIONS_ADMIN = "20000000-0000-4000-8000-000000000002";
const BILLING_ANALYST = "20000000-0000-4000-8000-000000000005";
const PLATFORM_OWNER = "20000000-0000-4000-8000-000000000001";

function setStatus(queryClient: QueryClient, id: string, status: RoleStatus) {
    return new MutationObserver(
        queryClient,
        rolesMutations.updateStatus(queryClient),
    ).mutate({ id, status });
}

function removeRole(queryClient: QueryClient, id: string) {
    return new MutationObserver(
        queryClient,
        rolesMutations.remove(queryClient),
    ).mutate(id);
}

describe("rolesMutations.updateStatus", () => {
    it("changes the status, writes detail(id) and invalidates ['roles']", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();
        await queryClient.fetchQuery(rolesQueries.list());

        const updated = await setStatus(
            queryClient,
            OPERATIONS_ADMIN,
            "INACTIVE",
        );

        expect(updated.status).toBe("INACTIVE");
        expect(
            queryClient.getQueryData(rolesKeys.detail(OPERATIONS_ADMIN)),
        ).toEqual(updated);
        expect(
            queryClient.getQueryState(rolesKeys.list({}))?.isInvalidated,
        ).toBe(true);
        expect(
            getMockStore().roles.PLATFORM.find(r => r.id === OPERATIONS_ADMIN)
                ?.status,
        ).toBe("INACTIVE");
    });

    it("refuses a built in role with SYSTEM_ROLE_LOCKED", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            setStatus(queryClient, PLATFORM_OWNER, "INACTIVE"),
        ).rejects.toMatchObject({ status: 409, code: "SYSTEM_ROLE_LOCKED" });
    });
});

describe("rolesMutations.remove", () => {
    it("deletes the role and drops its detail and users queries", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();
        await queryClient.fetchQuery(rolesQueries.detail(BILLING_ANALYST));
        await queryClient.fetchQuery(rolesQueries.users(BILLING_ANALYST));

        await removeRole(queryClient, BILLING_ANALYST);

        expect(
            queryClient.getQueryState(rolesKeys.detail(BILLING_ANALYST)),
        ).toBeUndefined();
        expect(
            queryClient.getQueryState(rolesKeys.users(BILLING_ANALYST)),
        ).toBeUndefined();
        expect(getMockStore().roles.PLATFORM.map(r => r.id)).not.toContain(
            BILLING_ANALYST,
        );
    });

    it("refuses a role with holders with ROLE_IN_USE and the count", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            removeRole(queryClient, OPERATIONS_ADMIN),
        ).rejects.toMatchObject({
            status: 409,
            code: "ROLE_IN_USE",
            details: { assignedUsers: 4 },
        });
    });

    it("refuses a built in role with SYSTEM_ROLE_LOCKED", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            removeRole(queryClient, PLATFORM_OWNER),
        ).rejects.toMatchObject({ status: 409, code: "SYSTEM_ROLE_LOCKED" });
    });

    it("says ROLE_NOT_FOUND for an unknown id", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            removeRole(queryClient, "20000000-0000-4000-8000-999999999999"),
        ).rejects.toMatchObject({ status: 404, code: "ROLE_NOT_FOUND" });
    });
});
