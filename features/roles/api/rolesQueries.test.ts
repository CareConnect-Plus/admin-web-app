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
import type { RoleInput } from "@/features/roles/types";
import { setSession } from "@/lib/api/session";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0006 AC-13 (query keys rooted per area, mutation invalidates),
// AC-14 (portal prefix), AC-18 (writes land in the mock store)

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
            module: "VISIT_OPERATIONS",
            read: true,
            write: true,
            configure: false,
        },
    ],
} as RoleInput;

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
            "Support Lead",
            "Billing Analyst",
        ]);
    });

    it("lists the TENANT roles for a tenant admin", async () => {
        await signInAs("kyc@careconnect.test");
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

        const created = await createRole(queryClient, input);

        expect(created).toMatchObject({
            name: "Night Shift Lead",
            isSystem: false,
            lastModifiedBy: { email: "platform@careconnect.test" },
        });
        expect(created.permissions[0]).toMatchObject({
            module: "VISIT_OPERATIONS",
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
        await signInAs("kyc@careconnect.test");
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
            createRole(queryClient, { ...input, name: "support lead" }),
        ).rejects.toMatchObject({ status: 409, code: "ROLE_NAME_TAKEN" });
    });

    it("refuses an empty name", async () => {
        await signInAs("platform@careconnect.test");
        const queryClient = createTestQueryClient();

        await expect(
            createRole(queryClient, { ...input, name: "   " }),
        ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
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
