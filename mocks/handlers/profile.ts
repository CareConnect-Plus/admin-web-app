import { http, HttpResponse } from "msw/http";

import type { ResendInput } from "@/features/auth/types";
import type {
    ChangePasswordInput,
    MfaChangeInput,
    MfaCodeInput,
    MyLogin,
    MyProfile,
} from "@/features/profile/types";
import { splitName } from "@/features/profile/profileLabels";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, type Caller } from "@/mocks/caller";
import { WRONG_PASSWORD } from "@/mocks/fixtures/auth";
import {
    answerResend,
    challengeInvalid,
    createChallenge,
    MAX_RESENDS,
    readChallenge,
    refuseCode,
} from "@/mocks/handlers/auth";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore, type MockAccount } from "@/mocks/store";

/*
 * The mock `profile` group (spec 0033), on the platform portal only, as the
 * backend has it. `WRONG_PASSWORD` is never the current password, and the
 * codes that fail are the sign in ones (`mocks/fixtures/auth.ts`).
 */

const PROFILE = apiUrl("/api/v1/admin/sys/profile");
const HOUR = 3_600_000;

/** STUB: what this admin has changed, made on first use. */
function accountOf(caller: Caller): MockAccount {
    const { accounts } = getMockStore();
    return (accounts[caller.email] ??= {
        avatarUrl: null,
        mfaEnabled: true,
        mfaRequested: null,
    });
}

function toProfile(caller: Caller): MyProfile {
    const { avatarUrl, mfaEnabled } = accountOf(caller);
    return {
        adminId: "ADM-00124", // STUB:
        ...splitName(caller.fullName),
        fullName: caller.fullName,
        email: caller.email,
        roleName: caller.roleName,
        avatarUrl,
        mfaEnabled,
        mfaCanBeTurnedOff: true, // STUB:
    };
}

/** STUB: this device, one still signed in elsewhere, and one that ended. */
function loginsOf(caller: Caller): MyLogin[] {
    const ago = (hours: number) =>
        new Date(Date.now() - hours * HOUR).toISOString();
    return [
        {
            sessionId: caller.sessionId,
            device: "Chrome · macOS",
            ipAddress: "102.89.34.17",
            signedInAt: ago(1),
            lastActivityAt: ago(0),
            active: true,
            current: true,
        },
        {
            sessionId: "SES-STUBPHONE",
            device: "Safari · iOS",
            ipAddress: "102.89.34.90",
            signedInAt: ago(5),
            lastActivityAt: ago(2),
            active: true,
            current: false,
        },
        {
            sessionId: "SES-STUBOLD",
            device: null,
            ipAddress: null,
            signedInAt: ago(200),
            lastActivityAt: ago(199),
            active: false,
            current: false,
        },
    ];
}

/** STUB: the file as a data link, so an image tag can show it. */
async function toDataUrl(file: File) {
    let binary = "";
    for (const byte of new Uint8Array(await file.arrayBuffer()))
        binary += String.fromCharCode(byte);
    return `data:${file.type};base64,${btoa(binary)}`;
}

export const profileHandlers = [
    http.get(PROFILE, async ({ request }) => {
        await mockLatency();
        const { caller, error } = mockCaller(request, "PLATFORM");
        return error ?? HttpResponse.json(toProfile(caller));
    }),

    http.get(`${PROFILE}/logins`, async ({ request }) => {
        await mockLatency();
        const { caller, error } = mockCaller(request, "PLATFORM");
        return error ?? HttpResponse.json(loginsOf(caller));
    }),

    http.post(`${PROFILE}/photo`, async ({ request }) => {
        await mockLatency();
        const { caller, error } = mockCaller(request, "PLATFORM");
        if (error) return error;
        const file = (await request.formData()).get("file");
        if (
            !file ||
            typeof file === "string" ||
            !/^image\/(png|jpeg)$/.test(file.type)
        ) {
            return apiError(
                400,
                "INVALID_IMAGE",
                "Upload a PNG or JPG image.", // ASSUMED: message text
            );
        }
        accountOf(caller).avatarUrl = await toDataUrl(file);
        return HttpResponse.json(toProfile(caller));
    }),

    http.post(`${PROFILE}/password`, async ({ request }) => {
        await mockLatency();
        const { error } = mockCaller(request, "PLATFORM");
        if (error) return error;
        const body = await readJson<ChangePasswordInput>(request);
        if (body.currentPassword === WRONG_PASSWORD) {
            return apiError(
                400,
                "INCORRECT_PASSWORD",
                "Your current password is incorrect.", // ASSUMED: message text
            );
        }
        if (body.newPassword !== body.confirmPassword) {
            return apiError(
                400,
                "PASSWORDS_DO_NOT_MATCH",
                "The passwords do not match.", // ASSUMED: message text
            );
        }
        if (body.newPassword === body.currentPassword) {
            return apiError(
                400,
                "PASSWORD_REUSED",
                "Choose a password you have not used before.", // ASSUMED: message text
            );
        }
        return new HttpResponse(null, { status: 204 });
    }),

    http.post(`${PROFILE}/mfa`, async ({ request }) => {
        await mockLatency();
        const { caller, error } = mockCaller(request, "PLATFORM");
        if (error) return error;
        const { enabled } = await readJson<MfaChangeInput>(request);
        const account = accountOf(caller);
        if (enabled === undefined || enabled === account.mfaEnabled) {
            return apiError(
                409,
                "NO_CHANGE",
                "Two-factor authentication is already set that way.", // ASSUMED: message text
            );
        }
        account.mfaRequested = enabled;
        return HttpResponse.json(
            createChallenge({
                email: caller.email,
                rememberDevice: false,
                resendsRemaining: MAX_RESENDS,
            }),
        );
    }),

    http.post(`${PROFILE}/mfa/verify`, async ({ request }) => {
        await mockLatency();
        const { caller, error } = mockCaller(request, "PLATFORM");
        if (error) return error;
        const body = await readJson<MfaCodeInput>(request);
        const account = accountOf(caller);
        if (
            account.mfaRequested === null ||
            readChallenge(body.challengeId)?.email !== caller.email
        ) {
            return challengeInvalid();
        }
        const refused = refuseCode(body.code);
        if (refused) return refused;
        account.mfaEnabled = account.mfaRequested;
        account.mfaRequested = null;
        return HttpResponse.json(toProfile(caller));
    }),

    // With `auth` real, a new code for a challenge made above still has to come
    // from here. Any other challenge is the real server's, so it passes through.
    http.post(apiUrl("/api/v1/admin/auth/mfa/resend"), async ({ request }) => {
        const body = await readJson<ResendInput>(request.clone());
        const challenge = readChallenge(body.challengeId);
        if (!challenge) return;
        await mockLatency();
        return answerResend(challenge);
    }),
];
