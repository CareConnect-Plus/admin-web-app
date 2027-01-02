import type { Challenge } from "@/features/auth/types";
import type {
    ChangePasswordInput,
    MfaChangeInput,
    MfaCodeInput,
    MyLogin,
    MyProfile,
} from "@/features/profile/types";
import { apiClient } from "@/lib/api/client";

/*
 * The My Profile calls (spec 0033). The backend has them on the platform
 * portal only, open to every platform role. A new code for `requestMfaChange`
 * comes from `authApi.resend`, with the same challenge id.
 */
const PROFILE = "/api/v1/admin/sys/profile";

export const profileApi = {
    async get(signal?: AbortSignal): Promise<MyProfile> {
        const { data } = await apiClient.get<MyProfile>(PROFILE, { signal });
        return data;
    },

    /** This device first, then the most recent; at most 10. */
    async logins(signal?: AbortSignal): Promise<MyLogin[]> {
        const { data } = await apiClient.get<MyLogin[]>(`${PROFILE}/logins`, {
            signal,
        });
        return data;
    },

    async uploadPhoto(file: File): Promise<MyProfile> {
        const body = new FormData();
        body.append("file", file);
        const { data } = await apiClient.post<MyProfile>(
            `${PROFILE}/photo`,
            body,
            // Replaces the client's JSON default, which would turn the form
            // into JSON. The browser adds the boundary itself.
            { headers: { "Content-Type": "multipart/form-data" } },
        );
        return data;
    },

    /** Signs out every other device; this one stays signed in. */
    async changePassword(input: ChangePasswordInput): Promise<void> {
        await apiClient.post(`${PROFILE}/password`, input);
    },

    /** Emails a code. Nothing changes until `verifyMfaChange`. */
    async requestMfaChange(input: MfaChangeInput): Promise<Challenge> {
        const { data } = await apiClient.post<Challenge>(
            `${PROFILE}/mfa`,
            input,
        );
        return data;
    },

    async verifyMfaChange(input: MfaCodeInput): Promise<MyProfile> {
        const { data } = await apiClient.post<MyProfile>(
            `${PROFILE}/mfa/verify`,
            input,
        );
        return data;
    },
};
