import { http, HttpResponse } from "msw/http";

import { stubMe } from "@/mocks/fixtures/stubMe";
import { MODULE_LABELS, isModuleKey } from "@/features/permissions/modules";
import type { RoleCard, RoleDetail, RoleInput } from "@/features/roles/types";
import type { Page, Portal } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { apiError, bearerToken, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import { verifyMockToken } from "@/mocks/tokens";

/*
 * The mock `roles` group (spec 0006 AC-15, AC-18): the list and create calls
 * on both portal prefixes, backed by the mock store. Lines that fake backend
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

/** The caller's email, when the bearer token is valid and fits the portal. */
function authorize(request: Request, portal: Portal) {
    const access = verifyMockToken(bearerToken(request), "access");
    if (!access) {
        return {
            error: apiError(
                401,
                "UNAUTHORIZED",
                "Your session is not valid. Please sign in again.",
            ),
        };
    }
    // STUB: the stub admin's portal decides which prefix it may call.
    if (stubMe(access.email).portal !== portal) {
        return {
            error: apiError(
                403,
                "PERMISSION_DENIED",
                "You don't have access to this.",
            ),
        };
    }
    return { email: access.email };
}

function handlersFor(portal: Portal) {
    const url = apiUrl(PREFIXES[portal]);
    return [
        http.get(url, async ({ request }) => {
            await mockLatency();
            const auth = authorize(request, portal);
            if (auth.error) return auth.error;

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
                    (!search || role.name.toLowerCase().includes(search)),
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
            const auth = authorize(request, portal);
            if (auth.error) return auth.error;

            const input = await readJson<RoleInput>(request);
            const name = (input.name ?? "").trim();
            if (!name) {
                return apiError(400, "VALIDATION_ERROR", "Enter a role name."); // ASSUMED: error code
            }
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
            const me = stubMe(auth.email);
            const role: RoleDetail = {
                id: crypto.randomUUID(),
                name,
                description: input.description ?? "",
                status: input.status ?? "ACTIVE",
                isSystem: false,
                editable: true,
                deletable: true,
                createdAt: now,
                lastModifiedAt: now,
                lastModifiedBy: { name: me.fullName, email: me.email },
                adminsAssigned: { count: 0, preview: [] },
                permissions: (input.permissions ?? []).map(grant => {
                    const moduleKey = grant.module ?? "";
                    return {
                        module: moduleKey,
                        label: isModuleKey(moduleKey)
                            ? MODULE_LABELS[moduleKey]
                            : moduleKey,
                        read: !!grant.read,
                        write: !!grant.write,
                        configure: !!grant.configure,
                    };
                }),
            };
            roles.push(role);
            return HttpResponse.json(role, { status: 201 });
        }),
    ];
}

export const rolesHandlers = [
    ...handlersFor("PLATFORM"),
    ...handlersFor("TENANT"),
];
