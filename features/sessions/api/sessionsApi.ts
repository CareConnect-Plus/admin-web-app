import type {
    SessionDetail,
    SessionListStatus,
    SessionRow,
    SessionSummary,
    SessionTerminated,
} from "@/features/sessions/types";
import { adminPath } from "@/lib/api/adminPath";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The sessions calls, on the signed in admin's portal prefix (spec 0006
 * AC-13, AC-14; spec 0008 API surface). The platform portal never sends
 * `scope`, so the backend's default (platform sessions only) applies.
 */

export type SessionListParams = {
    /** Always sent: the backend default is ACTIVE, the screen's is ALL. */
    status: SessionListStatus;
    search?: string;
    /** 0 based, as the API counts. */
    page: number;
    size: number;
};

function sessionPath(sessionId: string, suffix = "") {
    return adminPath(`/sessions/${encodeURIComponent(sessionId)}${suffix}`);
}

export const sessionsApi = {
    async list(
        params: SessionListParams,
        signal?: AbortSignal,
    ): Promise<Page<SessionRow>> {
        const { data } = await apiClient.get<Page<SessionRow>>(
            adminPath("/sessions"),
            { params, signal },
        );
        return data;
    },

    async summary(signal?: AbortSignal): Promise<SessionSummary> {
        const { data } = await apiClient.get<SessionSummary>(
            adminPath("/sessions/summary"),
            { signal },
        );
        return data;
    },

    async detail(
        sessionId: string,
        signal?: AbortSignal,
    ): Promise<SessionDetail> {
        const { data } = await apiClient.get<SessionDetail>(
            sessionPath(sessionId),
            { signal },
        );
        return data;
    },

    /** Ends the session now. 409 when it already ended or is your own. */
    async terminate(sessionId: string): Promise<SessionTerminated> {
        const { data } = await apiClient.post<SessionTerminated>(
            sessionPath(sessionId, "/terminate"),
        );
        return data;
    },

    /** `null` puts the session back on the platform default. */
    async timeout(
        sessionId: string,
        idleTimeoutMinutes: number | null,
    ): Promise<SessionDetail> {
        const { data } = await apiClient.patch<SessionDetail>(
            sessionPath(sessionId, "/timeout"),
            { idleTimeoutMinutes },
        );
        return data;
    },
};
