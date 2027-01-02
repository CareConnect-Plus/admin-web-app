// STUB: this whole file stands in for `GET /auth/me` until sign in calls the
// STUB: real API (spec 0005, Stub fixture roles). Delete it when feature 5
// STUB: wires the real call. Each statement sits on one line (prettier-ignore
// STUB: where needed) so every stubbed line keeps its own marker.
import { toAdminUser } from "@/features/auth/toAdminUser"; // STUB:
import type { AdminUser, Me, ModuleAccess } from "@/features/auth/types"; // STUB:
// prettier-ignore
import { MODULE_LABELS, PLATFORM_MODULES, TENANT_MODULES, type ModuleKey } from "@/features/permissions/modules"; // STUB:
import type { Portal } from "@/lib/api/types"; // STUB:
import { getMockStore } from "@/mocks/store"; // STUB:

type Levels = "r" | "rw" | "rwc"; // STUB:
type Grant = readonly [ModuleKey, Levels]; // STUB:
// prettier-ignore
type Fixture = [email: string | null, portal: Portal, roleName: string, isSystem: boolean, modules: readonly Grant[]]; // STUB:

// prettier-ignore
const all = (modules: readonly ModuleKey[], levels: Levels): Grant[] => modules.map(module => [module, levels]); // STUB:

// STUB: the rows of the spec's table, in order; the row number is N in the ids.
// STUB: a null email is the "any other email" row, so it must stay last.
// prettier-ignore
const FIXTURES: readonly Fixture[] = [ // STUB:
    ["platform@careconnect.test", "PLATFORM", "Platform Owner", true, all(PLATFORM_MODULES, "rwc")], // STUB:
    // ASSUMED: the Clinical Manager has Configure, which sign off needs (spec 0011).
    ["clinical@careconnect.test", "TENANT", "Clinical Manager", false, [["CLINICAL_MANAGEMENT", "rwc"], ["VISITS_OPERATIONS", "rw"], ["CARE_STAFF", "r"], ["REPORTS_ANALYTICS", "r"]]], // STUB:
    ["finance@careconnect.test", "TENANT", "Finance Manager", false, [["FINANCE", "rwc"], ["REPORTS_ANALYTICS", "r"], ["CARE_STAFF", "r"]]], // STUB:
    ["kyc@careconnect.test", "TENANT", "KYC Officer", false, [["CARE_STAFF", "rw"]]], // STUB:
    ["supervisors@careconnect.test", "TENANT", "Supervisor Manager", false, [["CARE_STAFF", "rw"], ["VISITS_OPERATIONS", "r"]]], // STUB:
    ["support@careconnect.test", "TENANT", "Support Agent", false, [["COMMUNICATION", "rw"], ["SUPPORT", "rw"], ["CARE_STAFF", "r"]]], // STUB:
    ["readonly@careconnect.test", "TENANT", "Read Only Viewer", false, all(TENANT_MODULES, "r")], // STUB:
    // STUB: an editable role that may manage access, so self lockout can be tried (spec 0007 AC-17).
    ["access@careconnect.test", "PLATFORM", "Access Admin", false, [["ACCESS_MANAGEMENT", "rwc"], ["PLATFORM_MONITORING", "r"]]], // STUB:
    // STUB: a read only admin who still reaches Roles, for the AC-16 verify steps (spec 0007). No store role, so this matrix holds.
    ["viewer@careconnect.test", "PLATFORM", "Access Viewer", false, [["ACCESS_MANAGEMENT", "r"]]], // STUB:
    // STUB: write without configure, so the read only session controls can be seen and tested (spec 0009 AC-8). No store role, so this matrix holds.
    ["auditor@careconnect.test","PLATFORM","Access Auditor",false,[["ACCESS_MANAGEMENT","rw"],["SYSTEM_CONFIGURATION","r"]]], // STUB:
    [null, "TENANT", "Tenant Admin", true, all(TENANT_MODULES, "rwc")], // STUB:
]; // STUB:

// prettier-ignore
const idFor = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`; // STUB:

/** STUB: the session id the mock sign in gives fixture row `n` ("SES-STUB0004"). */
// prettier-ignore
export const stubSessionId = (n: number) => `SES-STUB${String(n).padStart(4, "0")}`; // STUB:

// STUB: every listed level string starts with r, so read is always true.
// prettier-ignore
const moduleAccess = ([module, levels]: Grant): ModuleAccess => ({ module, label: MODULE_LABELS[module], read: true, write: levels.includes("w"), configure: levels.includes("c") }); // STUB:
// STUB: the built in Tenant Admin's derived grants come from `toAdminUser` (spec 0009 AC-1), not from a module row.

/** STUB: every fixture admin with an email, as the sessions mock seeds them. */
export function stubAdmins(): Me[] {
    // prettier-ignore
    return FIXTURES.flatMap(([email]) => (email ? [fixtureMe(email)] : [])); // STUB:
}

/**
 * STUB: the `Me` the API would return for this email. When the mock store
 * holds an editable role with the stub's role name, its id, status and matrix
 * win, so a change to your own role shows on the next `/auth/me` (spec 0007
 * AC-17). Built in roles keep the stub's full matrix.
 */
export function stubMe(email: string): Me {
    const me = fixtureMe(email); // STUB:
    // prettier-ignore
    const role = getMockStore().roles[me.portal].find(r => r.name === me.assignedRole.name && !r.isSystem); // STUB:
    if (!role) return me; // STUB:
    // STUB: an inactive role grants nothing; a row with no flag is no grant.
    // prettier-ignore
    const permissions = role.status === "ACTIVE" ? role.permissions.filter(p => p.read || p.write || p.configure) : []; // STUB:
    // prettier-ignore
    return { ...me, assignedRole: { id: role.id, name: role.name, status: role.status, isSystem: role.isSystem }, permissions, canManageAccess: permissions.some(p => p.module === "ACCESS_MANAGEMENT" && p.configure) }; // STUB:
}

/** STUB: the fixture row's `Me`, before the mock store has its say. */
function fixtureMe(email: string): Me {
    const key = email.trim().toLowerCase(); // STUB:
    const found = FIXTURES.findIndex(([fixtureEmail]) => fixtureEmail === key); // STUB:
    const row = found === -1 ? FIXTURES.length - 1 : found; // STUB:
    const [, portal, roleName, isSystem, modules] = FIXTURES[row]; // STUB:
    const n = row + 1; // STUB:
    const isPlatform = portal === "PLATFORM"; // STUB:
    // prettier-ignore
    const canManageAccess = modules.some(([m, l]) => m === "ACCESS_MANAGEMENT" && l.includes("c")); // STUB:

    // prettier-ignore
    return { // STUB:
        id: idFor("00000000", n), // STUB:
        email: key, // STUB:
        fullName: `Stub ${roleName}`, // STUB:
        role: isPlatform ? "ROLE_SUPER_ADMIN" : "ROLE_TENANT_ADMIN", // STUB:
        portal, // STUB:
        tenantSlug: isPlatform ? null : "brightcare", // STUB:
        organisationName: isPlatform ? "CareConnect" : "Bright Care", // STUB:
        sessionId: stubSessionId(n), // STUB: one per row, so "This device" marks only yours
        assignedRole: { id: idFor("10000000", n), name: roleName, status: "ACTIVE", isSystem }, // STUB:
        canManageAccess, // STUB:
        avatarUrl: getMockStore().accounts[key]?.avatarUrl ?? null, // STUB:
        permissions: modules.map(moduleAccess), // STUB:
    }; // STUB:
}

/** STUB: the signed in admin for this email, through the real `toAdminUser`. */
export function stubAdminUser(email: string): AdminUser {
    return toAdminUser(stubMe(email)); // STUB:
}
