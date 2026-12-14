import { http, HttpResponse } from "msw/http";

import type {
    RoleCard,
    RoleDetail,
    RoleInput,
    RoleStatus,
    RoleSummary,
} from "@/features/roles/types";
import type { Page, Portal } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission } from "@/mocks/caller";
import { MOCK_MODULES, mockModuleLabel } from "@/mocks/fixtures/roles";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `roles` group (spec 0006 AC-15, AC-18; spec 0007 AC-20): the
 * summary, modules, list, detail, users, create, update, status and delete
 * calls on both portal
 * prefixes, backed by the mock store. Lines that fake backend
 * rules are marked `STUB:`, unconfirmed error codes `ASSUMED:`.
 */

const PREFIXES: Record<Portal, string> = {
    PLATFORM: "/api/v1/admin/sys/roles",
    TENANT: "/api/v1/admin/tenant/roles",
};

const DEFAULT_PAGE_SIZE = 9;

function toCard(role: RoleDetail): RoleCard {
    return {
        id: role.id,
        name: role.name,
        description: role.description,
        status: role.status,
        isSystem: role.isSystem,
        adminsAssigned: role.adminsAssigned,
        lastModifiedAt: role.lastModifiedAt,
        lastModifiedBy: role.lastModifiedBy,
    };
}

function roleNotFound() {
    return apiError(404, "ROLE_NOT_FOUND", "This role no longer exists.");
}

/**
 * The API's field rules for a create or update body (spec 0007 AC-8), or
 * null when the body passes.
 */
function validateRoleInput(portal: Portal, input: Partial<RoleInput>) {
    const name = (input.name ?? "").trim();
    const description = (input.description ?? "").trim();
    // STUB: the backend's name rule, 2 to 60 characters after trimming.
    if (name.length < 2 || name.length > 60) {
        return apiError(
            400,
            "INVALID_NAME",
            "Role name must be 2 to 60 characters.",
        ); // ASSUMED: message text
    }
    // STUB: the backend's description rule, required and at most 500.
    if (!description || description.length > 500) {
        return apiError(
            400,
            "INVALID_DESCRIPTION",
            "Description is required and must be 500 characters or fewer.",
        ); // ASSUMED: message text
    }
    const known = new Set(MOCK_MODULES[portal].map(module => module.key));
    // STUB: every permission must name a module this portal lists.
    const unknown = (input.permissions ?? []).find(
        grant => !known.has(grant.module ?? ""),
    );
    if (unknown) {
        return apiError(
            400,
            "INVALID_MODULE",
            `Unknown module: ${unknown.module ?? ""}.`,
        ); // ASSUMED: message text
    }
    return null;
}

/** The stored matrix for a create or update body. */
function toPermissions(portal: Portal, input: Partial<RoleInput>) {
    return (input.permissions ?? []).map(grant => {
        const moduleKey = grant.module ?? "";
        return {
            module: moduleKey,
            label: mockModuleLabel(portal, moduleKey),
            read: !!grant.read,
            write: !!grant.write,
            configure: !!grant.configure,
        };
    });
}

function systemRoleLocked() {
    return apiError(
        409,
        "SYSTEM_ROLE_LOCKED",
        "Built in roles cannot be changed.",
    ); // ASSUMED: message text
}

function handlersFor(portal: Portal) {
    const url = apiUrl(PREFIXES[portal]);
    return [
        // Before the list, so `/roles/summary` never reads as a role id.
        http.get(`${url}/summary`, async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;

            const roles = getMockStore().roles[portal];
            // ASSUMED: field names (the snapshot points at the sessions Summary).
            const body: RoleSummary = {
                totalRoles: roles.length,
                // STUB: counts holders per role; the backend counts distinct admins.
                assignedUsers: roles.reduce(
                    (sum, role) => sum + role.adminsAssigned.count,
                    0,
                ),
                activeRoles: roles.filter(role => role.status === "ACTIVE")
                    .length,
            };
            return HttpResponse.json(body);
        }),

        // Before `/:roleId`, for the same reason.
        http.get(`${url}/modules`, async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;
            return HttpResponse.json(MOCK_MODULES[portal]);
        }),

        http.get(`${url}/:roleId`, async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;

            const role = getMockStore().roles[portal].find(
                r => r.id === params.roleId,
            );
            if (!role) return roleNotFound();
            return HttpResponse.json(role);
        }),

        http.get(`${url}/:roleId/users`, async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;

            const store = getMockStore();
            const role = store.roles[portal].find(r => r.id === params.roleId);
            if (!role) return roleNotFound();
            return HttpResponse.json(store.roleUsers[role.id] ?? []);
        }),

        http.get(url, async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.read",
            );
            if (denied) return denied;

            const params = new URL(request.url).searchParams;
            const status = params.get("status") ?? "ALL";
            const search = (params.get("search") ?? "").trim().toLowerCase();
            const page = Math.max(0, Number(params.get("page") ?? 0) || 0); // ASSUMED: pages start at 0
            const size = Math.max(
                1,
                Number(params.get("size") ?? DEFAULT_PAGE_SIZE) ||
                    DEFAULT_PAGE_SIZE,
            );

            const matching = getMockStore().roles[portal].filter(
                role =>
                    (status === "ALL" || role.status === status) &&
                    // STUB: search matches the name or the description.
                    (!search ||
                        role.name.toLowerCase().includes(search) ||
                        role.description.toLowerCase().includes(search)),
            );
            const body: Page<RoleCard> = {
                items: matching
                    .slice(page * size, page * size + size)
                    .map(toCard),
                page,
                size,
                totalItems: matching.length,
                totalPages: Math.ceil(matching.length / size),
            };
            return HttpResponse.json(body);
        }),

        http.post(url, async ({ request }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.configure",
            );
            if (denied) return denied;

            const input = await readJson<RoleInput>(request);
            const invalid = validateRoleInput(portal, input);
            if (invalid) return invalid;
            const name = (input.name ?? "").trim();
            const roles = getMockStore().roles[portal];
            // STUB: role names are unique per portal.
            if (
                roles.some(
                    role => role.name.toLowerCase() === name.toLowerCase(),
                )
            ) {
                return apiError(
                    409,
                    "ROLE_NAME_TAKEN",
                    "A role with this name already exists.",
                ); // ASSUMED: error code
            }

            const now = new Date().toISOString();
            const role: RoleDetail = {
                id: crypto.randomUUID(),
                name,
                description: (input.description ?? "").trim(),
                status: input.status ?? "ACTIVE",
                isSystem: false,
                editable: true,
                deletable: true,
                createdAt: now,
                lastModifiedAt: now,
                lastModifiedBy: {
                    name: auth.caller.fullName,
                    email: auth.caller.email,
                },
                adminsAssigned: { count: 0, preview: [] },
                permissions: toPermissions(portal, input),
            };
            roles.push(role);
            getMockStore().roleUsers[role.id] = [];
            return HttpResponse.json(role, { status: 201 });
        }),

        http.put(`${url}/:roleId`, async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.configure",
            );
            if (denied) return denied;

            const roles = getMockStore().roles[portal];
            const index = roles.findIndex(r => r.id === params.roleId);
            if (index === -1) return roleNotFound();
            const current = roles[index];
            // STUB: built in roles refuse every change.
            if (!current.editable) return systemRoleLocked();

            const input = await readJson<RoleInput>(request);
            const invalid = validateRoleInput(portal, input);
            if (invalid) return invalid;
            const name = (input.name ?? "").trim();
            // STUB: role names are unique per portal; the role keeps its own.
            if (
                roles.some(
                    role =>
                        role.id !== current.id &&
                        role.name.toLowerCase() === name.toLowerCase(),
                )
            ) {
                return apiError(
                    409,
                    "ROLE_NAME_TAKEN",
                    "A role with this name already exists.",
                );
            }

            const updated: RoleDetail = {
                ...current,
                name,
                description: (input.description ?? "").trim(),
                status: input.status ?? current.status,
                lastModifiedAt: new Date().toISOString(),
                lastModifiedBy: {
                    name: auth.caller.fullName,
                    email: auth.caller.email,
                },
                // STUB: the PUT replaces the whole matrix.
                permissions: toPermissions(portal, input),
            };
            roles[index] = updated;
            return HttpResponse.json(updated);
        }),

        http.patch(`${url}/:roleId/status`, async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.configure",
            );
            if (denied) return denied;

            const roles = getMockStore().roles[portal];
            const index = roles.findIndex(r => r.id === params.roleId);
            if (index === -1) return roleNotFound();
            const current = roles[index];
            // STUB: built in roles refuse every change.
            if (!current.editable) return systemRoleLocked();

            const { status } = await readJson<{ status?: RoleStatus }>(request);
            // STUB: the backend's status rule.
            if (status !== "ACTIVE" && status !== "INACTIVE") {
                return apiError(
                    400,
                    "INVALID_STATUS",
                    "Status must be ACTIVE or INACTIVE.",
                ); // ASSUMED: message text
            }

            const updated: RoleDetail = {
                ...current,
                status,
                lastModifiedAt: new Date().toISOString(),
                lastModifiedBy: {
                    name: auth.caller.fullName,
                    email: auth.caller.email,
                },
            };
            roles[index] = updated;
            return HttpResponse.json(updated);
        }),

        http.delete(`${url}/:roleId`, async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, portal);
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                "ACCESS_MANAGEMENT.configure",
            );
            if (denied) return denied;

            const store = getMockStore();
            const roles = store.roles[portal];
            const index = roles.findIndex(r => r.id === params.roleId);
            if (index === -1) return roleNotFound();
            const current = roles[index];
            // STUB: built in roles can never be deleted.
            if (!current.deletable) return systemRoleLocked();
            // STUB: a role anyone holds cannot be deleted.
            if (current.adminsAssigned.count > 0) {
                return apiError(
                    409,
                    "ROLE_IN_USE",
                    "This role is assigned to users.",
                    { assignedUsers: current.adminsAssigned.count },
                ); // ASSUMED: message text
            }

            roles.splice(index, 1);
            delete store.roleUsers[current.id];
            return new HttpResponse(null, { status: 204 });
        }),
    ];
}

export const rolesHandlers = [
    ...handlersFor("PLATFORM"),
    ...handlersFor("TENANT"),
];
