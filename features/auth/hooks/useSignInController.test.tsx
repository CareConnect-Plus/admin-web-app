import { configureStore } from "@reduxjs/toolkit";
import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer, { selectUser } from "@/features/auth/reducer/authSlice";
import type { Challenge } from "@/features/auth/types";
import { MESSAGES } from "@/lib/api/errors";
import type { Portal } from "@/lib/api/types";
import { saveTrustedDevice } from "@/lib/api/trustedDevices";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import {
    DISABLED_EMAIL,
    LOCKED_EMAIL,
    MULTI_ORG_EMAIL,
    SUSPENDED_EMAIL,
    WRONG_PASSWORD,
} from "@/mocks/fixtures/auth";
import { server } from "@/mocks/node";

const { useRouter } = vi.hoisted(() => ({ useRouter: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter }));

import {
    ACCOUNT_DISABLED_MESSAGE,
    LOCKED_MESSAGE,
    ORGANISATION_REQUIRED_MESSAGE,
    ORGANISATION_SUSPENDED_MESSAGE,
    PASSWORD_RULE_MESSAGE,
    useSignInController,
    WRONG_CREDENTIALS_MESSAGE,
} from "./useSignInController";

// covers: spec 0002 AC-2 (email rules), AC-3 (password rules, one message at
// a time), AC-4 (login body, challenge handed on), AC-5 (wrong password),
// AC-6 (lockout), AC-7 (other login errors and the fallback), AC-8 (a
// trusted device signs in with no code), AC-14 (dev code logged once),
// AC-15a (a late answer is dropped), AC-17 (no local attempt counter)

const LOGIN = apiUrl("/api/v1/admin/auth/login");
const PASSWORD = "Valid-Pass-123!";

type Options = {
    portal?: Portal;
    initialEmail?: string;
    initialRememberDevice?: boolean;
    initialError?: string | null;
};

function setup(options: Options = {}) {
    const store = configureStore({ reducer: { auth: authReducer } });
    const onChallenge = vi.fn();
    const view = renderHook(
        () =>
            useSignInController({
                portal: options.portal ?? "TENANT",
                initialEmail: options.initialEmail,
                initialRememberDevice: options.initialRememberDevice,
                initialError: options.initialError,
                onChallenge,
            }),
        {
            wrapper: ({ children }) => (
                <TestProviders store={store}>{children}</TestProviders>
            ),
        },
    );
    return { ...view, store, onChallenge };
}

type Result = ReturnType<typeof setup>["result"];

async function fill(
    result: Result,
    values: { email?: string; password?: string; rememberDevice?: boolean },
) {
    await act(async () => {
        await result.current.formik.setValues(
            { ...result.current.formik.values, ...values },
            false,
        );
    });
}

async function submit(result: Result) {
    await act(async () => {
        await result.current.formik.submitForm();
    });
}

/** Captures each login request body. */
function loginBodies() {
    const bodies: Record<string, unknown>[] = [];
    server.events.on("request:start", async ({ request }) => {
        if (request.url === LOGIN) {
            bodies.push(
                (await request.clone().json()) as Record<string, unknown>,
            );
        }
    });
    return bodies;
}

afterEach(() => {
    server.events.removeAllListeners();
    vi.restoreAllMocks();
});

describe("useSignInController email rules", () => {
    it.each([
        ["", "Enter your email address"],
        ["   ", "Enter your email address"],
        ["not-an-email", "Enter a valid email address"],
        [
            `${"a".repeat(243)}@example.com`,
            "Email address must be 254 characters or fewer",
        ],
    ])("shows the right message for %j", async (email, message) => {
        const { result } = setup();
        await fill(result, { email, password: PASSWORD });

        await submit(result);

        expect(result.current.formik.errors.email).toBe(message);
    });

    it("accepts an email of exactly 254 characters", async () => {
        const { result } = setup();
        await fill(result, {
            email: `${"a".repeat(242)}@example.com`,
            password: PASSWORD,
        });

        await act(async () => {
            await result.current.formik.validateForm();
        });

        expect(result.current.formik.errors.email).toBeUndefined();
    });
});

describe("useSignInController password rules", () => {
    it("asks for a password when it is empty", async () => {
        const { result } = setup();
        await fill(result, { email: "kyc@careconnect.test", password: "" });

        await submit(result);

        expect(result.current.formik.errors.password).toBe(
            "Enter your password",
        );
    });

    it.each([
        ["too short", "Short1!"],
        ["no special character", "NoSpecial12345"],
        ["no uppercase", "lowercase-123!"],
        ["no lowercase", "UPPERCASE-123!"],
        ["no digit", "No-Digits-Here!"],
    ])("shows the single rule message when it has %s", async (_, password) => {
        const { result } = setup();
        await fill(result, { email: "kyc@careconnect.test", password });

        await submit(result);

        expect(result.current.formik.errors.password).toBe(
            PASSWORD_RULE_MESSAGE,
        );
    });

    it("counts a space as a special character and does not trim it", async () => {
        const { result } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: "Valid Pass 123",
        });

        await act(async () => {
            await result.current.formik.validateForm();
        });

        expect(result.current.formik.errors.password).toBeUndefined();
    });

    it("sends nothing while a field is invalid", async () => {
        const bodies = loginBodies();
        const { result, onChallenge } = setup();
        await fill(result, { email: "kyc@careconnect.test", password: "x" });

        await submit(result);

        expect(bodies).toHaveLength(0);
        expect(onChallenge).not.toHaveBeenCalled();
    });
});

describe("useSignInController login", () => {
    it("sends the trimmed email, the password, the portal and the remember choice", async () => {
        const bodies = loginBodies();
        const { result } = setup({ portal: "PLATFORM" });
        await fill(result, {
            email: "  platform@careconnect.test  ",
            password: PASSWORD,
            rememberDevice: true,
        });

        await submit(result);

        expect(bodies).toEqual([
            {
                email: "platform@careconnect.test",
                password: PASSWORD,
                portal: "PLATFORM",
                rememberDevice: true,
            },
        ]);
    });

    it("hands the challenge on with the trimmed email and remember choice", async () => {
        const { result, onChallenge } = setup();
        await fill(result, {
            email: " kyc@careconnect.test ",
            password: PASSWORD,
        });

        await submit(result);

        expect(onChallenge).toHaveBeenCalledTimes(1);
        const [email, remember, challenge] = onChallenge.mock.calls[0] as [
            string,
            boolean,
            Challenge,
        ];
        expect(email).toBe("kyc@careconnect.test");
        expect(remember).toBe(false);
        expect(challenge.maskedEmail).toBe("k***@careconnect.test");
        expect(result.current.serverError).toBeNull();
    });

    it("logs the dev code to the console once", async () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        const { result } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: PASSWORD,
        });

        await submit(result);

        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(
            "[dev] Sign in code for k***@careconnect.test: 123456",
        );
    });

    it("signs in with no code step when this browser is a trusted device", async () => {
        const email = "kyc@careconnect.test";
        const login = await authApi.login({
            email,
            password: PASSWORD,
            rememberDevice: true,
        });
        const verified = await authApi.verify({
            challengeId: login.challenge!.challengeId,
            code: "123456",
        });
        saveTrustedDevice(
            email,
            verified.session!.trustedDeviceToken!,
            verified.session!.trustedDeviceExpiresAt!,
        );
        const { result, store, onChallenge } = setup();
        await fill(result, { email, password: PASSWORD });

        await submit(result);

        expect(onChallenge).not.toHaveBeenCalled();
        expect(selectUser(store.getState())?.email).toBe(email);
        expect(JSON.stringify(store.getState())).not.toContain(PASSWORD);
    });

    it("shows the generic message when the answer has neither a challenge nor a session", async () => {
        server.use(
            http.post(LOGIN, () =>
                HttpResponse.json({
                    status: "MFA_REQUIRED",
                    session: null,
                    challenge: null,
                }),
            ),
        );
        const { result, onChallenge } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: PASSWORD,
        });

        await submit(result);

        expect(result.current.serverError).toBe(MESSAGES.UNKNOWN);
        expect(onChallenge).not.toHaveBeenCalled();
    });

    it("drops an answer that lands after the step has gone", async () => {
        let release: () => void = () => {};
        let arrived: () => void = () => {};
        const requestArrived = new Promise<void>(resolve => {
            arrived = resolve;
        });
        server.use(
            http.post(LOGIN, async () => {
                arrived();
                await new Promise<void>(resolve => {
                    release = resolve;
                });
                return HttpResponse.json({
                    status: "MFA_REQUIRED",
                    session: null,
                    challenge: {
                        challengeId: "late-challenge",
                        maskedEmail: "k***@careconnect.test",
                        codeExpiresInSeconds: 600,
                        resendAvailableInSeconds: 60,
                        resendsRemaining: 5,
                        devCode: "123456",
                    },
                });
            }),
        );
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        const { result, unmount, onChallenge } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: PASSWORD,
        });

        let pending: Promise<void> = Promise.resolve();
        act(() => {
            pending = result.current.formik.submitForm();
        });
        await requestArrived;
        unmount();
        release();
        await pending;

        expect(onChallenge).not.toHaveBeenCalled();
        expect(info).not.toHaveBeenCalled();
    });
});

describe("useSignInController login errors", () => {
    it("says the password is wrong with no count, keeps the email, and clears the password quietly", async () => {
        const { result } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: WRONG_PASSWORD,
        });

        await submit(result);

        expect(result.current.serverError).toBe(WRONG_CREDENTIALS_MESSAGE);
        expect(result.current.serverError).not.toMatch(/\d/);
        expect(result.current.formik.values.email).toBe("kyc@careconnect.test");
        expect(result.current.formik.values.password).toBe("");
        expect(result.current.formik.touched.password).toBe(false);
        expect(result.current.formik.errors.password).toBeUndefined();
    });

    it("still asks the server after many wrong passwords (no local lockout)", async () => {
        const bodies = loginBodies();
        const { result } = setup();

        for (let attempt = 0; attempt < 6; attempt++) {
            await fill(result, {
                email: "kyc@careconnect.test",
                password: WRONG_PASSWORD,
            });
            await submit(result);
        }

        expect(bodies).toHaveLength(6);
        expect(result.current.serverError).toBe(WRONG_CREDENTIALS_MESSAGE);
    });

    it.each([
        ["locked", LOCKED_EMAIL, LOCKED_MESSAGE],
        ["disabled", DISABLED_EMAIL, ACCOUNT_DISABLED_MESSAGE],
        ["suspended", SUSPENDED_EMAIL, ORGANISATION_SUSPENDED_MESSAGE],
        [
            "in several organisations",
            MULTI_ORG_EMAIL,
            ORGANISATION_REQUIRED_MESSAGE,
        ],
    ])(
        "shows the right message and keeps both values when the account is %s",
        async (_, email, message) => {
            const { result } = setup();
            await fill(result, { email, password: PASSWORD });

            await submit(result);

            expect(result.current.serverError).toBe(message);
            expect(result.current.formik.values.email).toBe(email);
            expect(result.current.formik.values.password).toBe(PASSWORD);
        },
    );

    it("lets a later submit through after a lockout", async () => {
        const bodies = loginBodies();
        const { result } = setup();
        await fill(result, { email: LOCKED_EMAIL, password: PASSWORD });
        await submit(result);

        await submit(result);

        expect(bodies).toHaveLength(2);
    });

    it("shows the server's message for any other failure", async () => {
        server.use(
            http.post(LOGIN, () =>
                HttpResponse.json(
                    { error: "INVALID_PORTAL", message: "Wrong portal." },
                    { status: 400 },
                ),
            ),
        );
        const { result } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: PASSWORD,
        });

        await submit(result);

        expect(result.current.serverError).toBe("Wrong portal.");
        expect(result.current.formik.values.password).toBe(PASSWORD);
    });

    it("shows the network message when the server cannot be reached", async () => {
        server.use(http.post(LOGIN, () => HttpResponse.error()));
        const { result } = setup();
        await fill(result, {
            email: "kyc@careconnect.test",
            password: PASSWORD,
        });

        await submit(result);

        expect(result.current.serverError).toBe(MESSAGES.NETWORK);
    });

    it("clears the previous alert when a new submit starts", async () => {
        const { result } = setup({ initialError: "Earlier problem." });
        expect(result.current.serverError).toBe("Earlier problem.");
        await fill(result, {
            email: "kyc@careconnect.test",
            password: PASSWORD,
        });

        await submit(result);

        expect(result.current.serverError).toBeNull();
    });
});

describe("useSignInController initial values", () => {
    it("prefills the email and remember choice, and starts with an empty password", () => {
        const { result } = setup({
            initialEmail: "kyc@careconnect.test",
            initialRememberDevice: true,
        });

        expect(result.current.formik.values).toEqual({
            email: "kyc@careconnect.test",
            password: "",
            rememberDevice: true,
        });
    });

    it("starts with remember off and no alert by default", () => {
        const { result } = setup();

        expect(result.current.formik.values.rememberDevice).toBe(false);
        expect(result.current.serverError).toBeNull();
        expect(result.current.isLoading).toBe(false);
    });
});
