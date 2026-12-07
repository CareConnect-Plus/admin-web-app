import type { RoleDetail } from "@/features/roles/types";
import type { Portal } from "@/lib/api/types";
import { seedRoles } from "@/mocks/fixtures/roles";

/*
 * The in memory store the mock handlers read and write (spec 0006 AC-18). A
 * change made in mock mode shows until the page reloads. Tests reset it after
 * each test. It never exists in production.
 */

export type MockStore = {
    roles: Record<Portal, RoleDetail[]>;
};

function seed(): MockStore {
    return { roles: seedRoles() };
}

let store: MockStore = seed();

export function getMockStore(): MockStore {
    return store;
}

export function resetMockStore(): void {
    store = seed();
}
