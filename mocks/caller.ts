import { selectUser } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { isGroupMocked, type ApiConfig, apiConfig } from "@/lib/api/config";
import type { Portal } from "@/lib/api/types";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { apiError, bearerToken } from "@/mocks/respond";
import { verifyMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

/*
 * Who is calling a mocked group (spec 0006 AC-23). Every group handler asks
 * this, never the token itself, so a mocked group works with mocked and real
 * `auth` alike. The only `mocks/` file that imports the Redux store.
 */

export type Caller = {
    email: string;
    fullName: string;
    roleName: string;
    portal: Portal;
    /** The session this request belongs to; the sessions group marks it `current`. */
    sessionId: string;
    /** What this admin may do, through `toAdminUser` (spec 0009 AC-12). */
    permissions: Permission[];
};

export type CallerResult =
    | { caller: Caller; error?: undefined }
    | { caller?: undefined; error: Response };

const unauthorized = () =>
    apiError(
        401,
        "UNAUTHORIZED",
        "Your session is not valid. Please sign in again.",
    );

/**
 * The caller, or a 401 or 403 response. With `auth` mocked it needs a valid
 * mock access token and the caller is `stubMe(email)`. With `auth` real any
 * bearer passes (never decoded, stored or logged), and the caller is the
 * signed in admin the real `/auth/me` put in Redux.
 */
export function mockCaller(
    request: Request,
    portal: Portal,
    config: ApiConfig = apiConfig,
    getState: () => Parameters<typeof selectUser>[0] = store.getState,
): CallerResult {
    const token = bearerToken(request);
    let caller: Caller;

    if (isGroupMocked("auth", config)) {
        const access = verifyMockToken(token, "access");
        if (!access) return { error: unauthorized() };
        const user = stubAdminUser(access.email);
        caller = {
            email: user.email,
            fullName: user.fullName,
            roleName: user.role.name,
            portal: user.portal,
            sessionId: user.sessionId,
            permissions: user.permissions,
        };
    } else {
        if (!token) return { error: unauthorized() };
        const user = selectUser(getState());
        if (!user) return { error: unauthorized() };
        caller = {
            email: user.email,
            fullName: user.fullName || user.email,
            roleName: user.role.name,
            portal: user.portal,
            sessionId: user.sessionId,
            permissions: user.permissions,
        };
    }

    // STUB: the admin's portal decides which prefix it may call.
    if (caller.portal !== portal) {
        return {
            error: apiError(
                403,
                "PERMISSION_DENIED",
                "You don't have access to this.",
            ),
        };
    }
    return { caller };
}

/**
 * The 403 a handler answers when the caller lacks `permission`, or null when
 * it may pass (spec 0009 AC-11). The check reads the caller's permission list,
 * so a handler never inspects the role itself.
 */
export function requirePermission(
    caller: Caller,
    permission: Permission,
): Response | null {
    if (caller.permissions.includes(permission)) return null;
    return apiError(403, "PERMISSION_DENIED", "You don't have access to this."); // ASSUMED: error code
}
