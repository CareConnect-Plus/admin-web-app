import { http, HttpResponse } from "msw/http";

import type {
    AdminCards,
    AdminEditInput,
    AdminStatusInput,
    InviteCreated,
    PlatformAdminDetail,
    PlatformAdminStatus,
    PlatformInviteInput,
} from "@/features/admins/types";
import { apiUrl } from "@/lib/api/url";
import { toIsoDate } from "@/lib/format";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import {
    mockAdmin,
    mockInvitation,
    MOCK_ROLE_IDS,
} from "@/mocks/fixtures/admins";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import { fits, found, pageOf } from "@/mocks/tenantGroup";

/*
 * The mock `admins` group (spec 0028), backed by the mock store: the platform's
 * own admins. The active ones also fill the agent lists on escalated tickets
 * (spec 0027). Every line fakes a backend rule (`STUB:`). The codes come from
 * the API's own descriptions; all message text is `ASSUMED:`.
 */

const BASE = "/api/v1/admin/sys/admins";
type Context = { request: Request; id: string; caller: Caller };

/** ASSUMED: reading needs access management view, every change Configure. */
const on = (
    method: "get" | "post" | "put" | "delete",
    path: string,
    answer: (context: Context) => object | Promise<object>,
) =>
    http[method](apiUrl(`${BASE}${path}`), async ({ request, params }) => {
        await mockLatency();
        const auth = mockCaller(request, "PLATFORM");
        if (auth.error) return auth.error;
        const denied = requirePermission(
            auth.caller,
            method === "get"
                ? "ACCESS_MANAGEMENT.read"
                : "ACCESS_MANAGEMENT.configure",
        );
        if (denied) return denied;
        const body = await answer({
            request,
            id: String(params.id),
            caller: auth.caller,
        });
        return body instanceof Response ? body : HttpResponse.json(body);
    });

const admins = () => getMockStore().admins;
const find = (id: string) => admins().find(({ admin }) => admin.id === id);
const adminNotFound = () =>
    apiError(404, "ADMIN_NOT_FOUND", "This admin does not exist.");

/** The active role, or why it cannot be given. */
function roleOf(roleId: string | undefined) {
    const role = getMockStore().roles.PLATFORM.find(({ id }) => id === roleId);
    if (!role)
        return apiError(404, "ROLE_NOT_FOUND", "This role does not exist.");
    if (role.status !== "ACTIVE")
        return apiError(409, "ROLE_INACTIVE", "Activate the role first.");
    return role;
}

/** True when no other active admin holds the built in role. */
const isLastOwner = ({ admin }: PlatformAdminDetail) =>
    admin.roleId === MOCK_ROLE_IDS.owner &&
    !admins().some(
        ({ admin: other }) =>
            other.id !== admin.id &&
            other.status === "ACTIVE" &&
            other.roleId === MOCK_ROLE_IDS.owner,
    );
const lastSuperAdmin = () =>
    apiError(
        409,
        "LAST_SUPER_ADMIN",
        "At least one active Super Admin must remain.",
    );

/** Sends a new invitation and answers as the API does. */
function invited(detail: PlatformAdminDetail): InviteCreated {
    const { admin } = detail;
    detail.invitation = mockInvitation();
    return {
        inviteId: detail.invitation.id,
        userId: admin.id,
        email: admin.email ?? "",
        fullName: admin.fullName ?? "",
        portal: "PLATFORM",
        tenantSlug: null,
        roleId: admin.roleId,
        roleName: admin.roleName,
        expiresAt: detail.invitation.expiresAt ?? "",
        emailSent: true,
        devInviteLink: "https://example.com/dev-invite",
    };
}
const notInvited = () =>
    apiError(409, "NOT_INVITED", "This invitation was already accepted.");

export const adminsHandlers = [
    // Before `/:id`, so these never read as an admin's id.
    on("get", "/directory", ({ request }) => {
        const query = new URL(request.url).searchParams;
        const roleIds = query
            .getAll("roleIds")
            .join()
            .split(",")
            .filter(Boolean);
        const [from, to] = [query.get("addedFrom"), query.get("addedTo")];
        return pageOf(
            query,
            admins()
                .map(({ admin }) => admin)
                .filter(admin => {
                    const day = toIsoDate(admin.createdAt);
                    return (
                        fits(query, "status", admin.status) &&
                        (roleIds.length === 0 ||
                            roleIds.includes(admin.roleId ?? "")) &&
                        (!from || day >= from) &&
                        (!to || day <= to) &&
                        found(
                            query,
                            admin.fullName,
                            admin.email,
                            admin.roleName,
                            admin.adminId,
                        )
                    );
                }),
        );
    }),
    on("get", "/summary", (): AdminCards => {
        const count = (status: PlatformAdminStatus) =>
            admins().filter(({ admin }) => admin.status === status).length;
        return {
            total: admins().length,
            active: count("ACTIVE"),
            pending: count("INVITED"),
        };
    }),
    on("post", "/invites", async ({ request, caller }) => {
        const input = await readJson<PlatformInviteInput>(request);
        const email = input.email?.trim().toLowerCase() ?? "";
        if (!email.includes("@"))
            return apiError(400, "INVALID_EMAIL", "Enter a valid email.");
        if (admins().some(({ admin }) => admin.email?.toLowerCase() === email))
            return apiError(409, "EMAIL_IN_USE", "This email is in use.");
        const role = roleOf(input.roleId);
        if (role instanceof Response) return role;
        const added = mockAdmin(admins().length, input.fullName ?? "", {
            id: crypto.randomUUID(),
            email,
            roleId: role.id,
            roleName: role.name,
            status: "INVITED",
            createdAt: new Date().toISOString(),
        });
        added.invitedBy = {
            name: caller.fullName,
            email: caller.email,
            avatarUrl: null,
        };
        admins().unshift(added);
        return HttpResponse.json(invited(added), { status: 201 });
    }),
    on("get", "/:id", ({ id }) => find(id) ?? adminNotFound()),
    on("put", "/:id", async ({ id, request }) => {
        const input = await readJson<AdminEditInput>(request);
        const detail = find(id);
        if (!detail) return adminNotFound();
        const { admin } = detail;
        if (admin.status === "DEACTIVATED")
            return apiError(409, "DEACTIVATED", "This admin is deactivated.");
        if (!input.fullName?.trim())
            return apiError(400, "FIELD_REQUIRED", "Enter a name.");
        // ASSUMED: keeping the role they hold is fine, even an inactive one.
        if (input.roleId !== admin.roleId) {
            const role = roleOf(input.roleId);
            if (role instanceof Response) return role;
            if (isLastOwner(detail)) return lastSuperAdmin();
            admin.roleId = role.id;
            admin.roleName = role.name;
        }
        admin.fullName = input.fullName.trim();
        return detail;
    }),
    on("post", "/:id/status", async ({ id, request, caller }) => {
        const input = await readJson<AdminStatusInput>(request);
        const detail = find(id);
        if (!detail) return adminNotFound();
        const { admin } = detail;
        const { status } = input;
        if (!status) return apiError(400, "FIELD_REQUIRED", "Choose a status.");
        if (admin.email === caller.email)
            return apiError(
                409,
                "CANNOT_CHANGE_SELF",
                "You cannot change your own status.",
            );
        if (admin.status === "INVITED")
            return apiError(409, "STILL_INVITED", "They have not joined yet.");
        if (admin.status === "DEACTIVATED")
            return apiError(409, "DEACTIVATED", "This admin is deactivated.");
        if (admin.status === status)
            return apiError(409, "NO_CHANGE", "They already have this status.");
        if (status === "ACTIVE") {
            admin.status = status;
            return detail;
        }
        if (!input.reason?.trim())
            return apiError(400, "FIELD_REQUIRED", "Choose a reason.");
        const today = toIsoDate(new Date());
        const effectiveDate = input.effectiveDate ?? today;
        if (effectiveDate < today)
            return apiError(
                400,
                "INVALID_DATE",
                "Choose today or a later date.",
            );
        if (isLastOwner(detail)) return lastSuperAdmin();
        if (effectiveDate > today) {
            detail.scheduledStatus = {
                status,
                reason: input.reason,
                details: input.details ?? null,
                effectiveDate,
                notifyAdmin: input.notifyAdmin ?? false,
                createdByName: caller.fullName,
                createdAt: new Date().toISOString(),
            };
            return detail;
        }
        admin.status = status;
        detail.activeSessions = 0;
        detail.scheduledStatus = null; // ASSUMED: a change today ends the plan.
        return detail;
    }),
    on("delete", "/:id/scheduled-status", ({ id }) => {
        const detail = find(id);
        if (!detail) return adminNotFound();
        if (!detail.scheduledStatus)
            return apiError(404, "NOTHING_SCHEDULED", "Nothing is scheduled.");
        detail.scheduledStatus = null;
        return detail;
    }),
    on("post", "/:id/invitation/resend", ({ id }) => {
        const detail = find(id);
        if (!detail) return adminNotFound();
        return detail.admin.status === "INVITED"
            ? invited(detail)
            : notInvited();
    }),
    on("delete", "/:id/invitation", ({ id }) => {
        const detail = find(id);
        if (!detail) return adminNotFound();
        if (detail.admin.status !== "INVITED") return notInvited();
        const store = getMockStore();
        store.admins = store.admins.filter(other => other !== detail);
        return new HttpResponse(null, { status: 200 });
    }),
];
