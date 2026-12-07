import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { server } from "@/mocks/node";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: nav.replace }),
    useSearchParams: () => new URLSearchParams(),
}));

import type { Portal } from "@/lib/api/types";

import { SignInScreen } from "./SignInScreen";

// covers: spec 0002 AC-1 (layout and copy per portal), AC-4 (portal and
// rememberDevice sent), AC-5 to AC-7 (login errors), AC-9 (the code step),
// AC-12 (back to log in, with and without an alert), AC-13 (resend), AC-14
// (devCode in the console), AC-15 (a correct code signs in)

const AUTH = "/api/v1/admin/auth";
const PASSWORD = "Valid-Pass-123!";

function loginBodies() {
    const bodies: Record<string, unknown>[] = [];
    server.events.on("request:start", async ({ request }) => {
        if (request.url.endsWith(`${AUTH}/login`)) {
            bodies.push(
                (await request.clone().json()) as Record<string, unknown>,
            );
        }
    });
    return bodies;
}

function setup(portal: Portal = "TENANT") {
    const store = configureStore({ reducer: { auth: authReducer } });
    const user = userEvent.setup();
    const view = render(
        <TestProviders store={store}>
            <SignInScreen portal={portal} />
        </TestProviders>,
    );
    return { ...view, store, user };
}

async function signIn(
    user: ReturnType<typeof userEvent.setup>,
    email = "kyc@careconnect.test",
    password = PASSWORD,
    { remember = false } = {},
) {
    await user.type(screen.getByLabelText(/Email address/), email);
    await user.type(screen.getByLabelText(/^Password/), password);
    if (remember) {
        await user.click(
            screen.getByRole("checkbox", { name: "Remember for 30 days" }),
        );
    }
    await user.click(screen.getByRole("button", { name: "Sign in" }));
}

async function toCodeStep(user: ReturnType<typeof userEvent.setup>) {
    await signIn(user);
    await screen.findByRole("heading", { level: 1, name: "Check your email" });
}

async function typeCode(
    user: ReturnType<typeof userEvent.setup>,
    code: string,
) {
    const first = screen.getByRole("textbox", { name: /OTP code/ });
    await user.click(first);
    await user.keyboard(code);
}

beforeEach(() => {
    nav.replace.mockClear();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(() => {
    server.events.removeAllListeners();
    vi.restoreAllMocks();
});

describe("credentials step", () => {
    it("uses the split layout and Figma copy for organisations, and sends TENANT", async () => {
        const bodies = loginBodies();
        const { container, user } = setup("TENANT");

        expect(
            container.querySelector('[data-variant="split"]'),
        ).not.toBeNull();
        expect(
            screen.getByText("Welcome back! Please enter your details."),
        ).toBeInTheDocument();
        expect(screen.queryByText(/Forgot password/)).toBeNull();

        await signIn(user, "kyc@careconnect.test", PASSWORD, {
            remember: true,
        });
        await screen.findByRole("heading", { name: "Check your email" });

        expect(bodies[0]).toMatchObject({
            email: "kyc@careconnect.test",
            portal: "TENANT",
            rememberDevice: true,
        });
    });

    it("uses the card layout for the platform, and sends PLATFORM", async () => {
        const bodies = loginBodies();
        const { container, user } = setup("PLATFORM");

        expect(container.querySelector('[data-variant="card"]')).not.toBeNull();

        await signIn(user, "platform@careconnect.test");
        await screen.findByRole("heading", { name: "Check your email" });

        expect(bodies[0]).toMatchObject({
            portal: "PLATFORM",
            rememberDevice: false,
        });
    });

    it("says the password is wrong with no count, and clears it", async () => {
        const { user } = setup();

        await signIn(user, "kyc@careconnect.test", "Wrong-Pass-123!");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Email or password is incorrect.",
        );
        expect(screen.getByLabelText(/^Password/)).toHaveValue("");
        expect(screen.getByLabelText(/Email address/)).toHaveValue(
            "kyc@careconnect.test",
        );
    });

    it.each([
        [
            "locked@careconnect.test",
            "Too many failed sign in attempts. Your account is locked for 15 minutes. Please try again later.",
        ],
        [
            "disabled@careconnect.test",
            "Your account has been disabled. Contact your administrator.",
        ],
        [
            "suspended@careconnect.test",
            "Your organisation's access has been suspended. Contact CareConnect support.",
        ],
        [
            "multi@careconnect.test",
            "Your email belongs to more than one organisation. Contact your administrator to sign in.",
        ],
    ])("shows the message for %s and keeps the values", async (email, text) => {
        const { user } = setup();

        await signIn(user, email);

        expect(await screen.findByRole("alert")).toHaveTextContent(text);
        expect(screen.getByLabelText(/^Password/)).toHaveValue(PASSWORD);
    });
});

describe("code step", () => {
    it("uses the plain layout, shows the masked email, and logs the dev code", async () => {
        const { container, user } = setup();

        await toCodeStep(user);

        expect(
            container.querySelector('[data-variant="plain"]'),
        ).not.toBeNull();
        expect(
            screen.getByText("Code sent to k***@careconnect.test"),
        ).toBeInTheDocument();
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(console.info).toHaveBeenCalledWith(
            "[dev] Sign in code for k***@careconnect.test: 123456",
        );
        expect(screen.queryByText("123456")).toBeNull();
        expect(screen.getByText(/Resend in 1:00/)).toBeInTheDocument();
        // AC-1a: the portal switch is on the credentials step only.
        expect(screen.queryByText(/Platform admin\?/)).toBeNull();
        expect(screen.queryByRole("link", { name: /Sign in to/ })).toBeNull();
    });

    it("signs in with a correct code", async () => {
        const { store, user } = setup();
        await toCodeStep(user);

        await typeCode(user, "123456");

        await waitFor(() =>
            expect(store.getState().auth.isAuthenticated).toBe(true),
        );
    });

    it("says how many attempts are left on a wrong code", async () => {
        const { user } = setup();
        await toCodeStep(user);

        await typeCode(user, "111111");

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "That code is not correct. You have 4 attempts left.",
        );
    });

    it("goes back to log in with an alert when the challenge is no longer valid", async () => {
        const { user } = setup();
        await toCodeStep(user);

        await typeCode(user, "222222");

        expect(
            await screen.findByRole("heading", { name: "Welcome back" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent(
            "This sign in attempt is no longer valid. Please sign in again.",
        );
        expect(screen.getByLabelText(/Email address/)).toHaveValue(
            "kyc@careconnect.test",
        );
        expect(screen.getByLabelText(/^Password/)).toHaveValue("");
        await waitFor(() =>
            expect(screen.getByLabelText(/^Password/)).toHaveFocus(),
        );
    });

    it("goes back to log in with no alert on Back to log in", async () => {
        const { user } = setup();
        await toCodeStep(user);

        await user.click(
            screen.getByRole("button", { name: "Back to log in" }),
        );

        expect(
            await screen.findByRole("heading", { name: "Welcome back" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    // A code error appearing on mouse down pushes the button down, so the
    // mouse up misses it and the first click is lost.
    it("shows no code error while Back to log in is pressed", async () => {
        const { user } = setup();
        await toCodeStep(user);

        await user.pointer({
            keys: "[MouseLeft>]",
            target: screen.getByRole("button", { name: "Back to log in" }),
        });

        expect(screen.queryByText("Enter the 6 digit code")).toBeNull();
    });
});

describe("resend", () => {
    function resendAvailableNow() {
        server.use(
            http.post(apiUrl(`${AUTH}/login`), () =>
                HttpResponse.json({
                    status: "MFA_REQUIRED",
                    session: null,
                    challenge: {
                        challengeId:
                            "mock-challenge.eyJlbWFpbCI6Imt5Y0BjYXJlY29ubmVjdC50ZXN0IiwicmVtZW1iZXJEZXZpY2UiOmZhbHNlLCJyZXNlbmRzUmVtYWluaW5nIjo1fQ",
                        maskedEmail: "k***@careconnect.test",
                        codeExpiresInSeconds: 600,
                        resendAvailableInSeconds: 0,
                        resendsRemaining: 5,
                        devCode: null,
                    },
                }),
            ),
        );
    }

    it("sends a new code and says so", async () => {
        resendAvailableNow();
        const { user } = setup();
        await toCodeStep(user);

        await user.click(
            screen.getByRole("button", { name: "Click to resend" }),
        );

        const notice = await screen.findByText(
            "We sent a new code to k***@careconnect.test.",
        );
        expect(notice.closest('[role="status"]')).not.toBeNull();
        expect(screen.getByText(/Resend in 1:00/)).toBeInTheDocument();
    });

    it("shows no code error while Click to resend is pressed", async () => {
        resendAvailableNow();
        const { user } = setup();
        await toCodeStep(user);

        await user.pointer({
            keys: "[MouseLeft>]",
            target: screen.getByRole("button", { name: "Click to resend" }),
        });

        expect(screen.queryByText("Enter the 6 digit code")).toBeNull();
    });

    it("restarts the countdown on RESEND_TOO_SOON", async () => {
        resendAvailableNow();
        server.use(
            http.post(apiUrl(`${AUTH}/mfa/resend`), () =>
                HttpResponse.json(
                    {
                        error: "RESEND_TOO_SOON",
                        message: "Wait.",
                        details: { retryAfterSeconds: 30 },
                    },
                    { status: 429 },
                ),
            ),
        );
        const { user } = setup();
        await toCodeStep(user);

        await user.click(
            screen.getByRole("button", { name: "Click to resend" }),
        );

        expect(await screen.findByText(/Resend in 0:30/)).toBeInTheDocument();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("goes back to log in on RESEND_LIMIT", async () => {
        resendAvailableNow();
        server.use(
            http.post(apiUrl(`${AUTH}/mfa/resend`), () =>
                HttpResponse.json(
                    { error: "RESEND_LIMIT", message: "No more." },
                    { status: 429 },
                ),
            ),
        );
        const { user } = setup();
        await toCodeStep(user);

        await user.click(
            screen.getByRole("button", { name: "Click to resend" }),
        );

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "You have requested too many codes. Please sign in again.",
        );
        expect(
            screen.getByRole("heading", { name: "Welcome back" }),
        ).toBeInTheDocument();
    });
});

// covers: spec 0002 AC-1a (the portal switch on the credentials step), AC-18
// (keyboard reach)
describe("portal switch", () => {
    const toPlatform = { name: "Sign in to the platform console" };

    it("sits outside the sign in form, so submitting never follows it", () => {
        setup("TENANT");

        const form = screen.getByRole("form", { name: "Sign in" });
        const link = screen.getByRole("link", toPlatform);

        expect(form).not.toContainElement(link);
    });

    it("is the next Tab stop after the Sign in button", async () => {
        const { user } = setup("TENANT");
        screen.getByRole("button", { name: "Sign in" }).focus();

        await user.tab();

        expect(screen.getByRole("link", toPlatform)).toHaveFocus();
    });

    it("never puts the typed email or password in its link", async () => {
        const { user } = setup("TENANT");

        await user.type(
            screen.getByLabelText(/Email address/),
            "kyc@careconnect.test",
        );
        await user.type(screen.getByLabelText(/^Password/), PASSWORD);

        const href = screen.getByRole("link", toPlatform).getAttribute("href");
        expect(href).toBe("/platform/sign-in");
        expect(href).not.toContain("careconnect");
    });

    it("comes back when the admin returns from the code step", async () => {
        const { user } = setup("PLATFORM");
        await toCodeStep(user);
        expect(screen.queryByRole("link", { name: /Sign in to/ })).toBeNull();

        await user.click(
            screen.getByRole("button", { name: "Back to log in" }),
        );

        expect(
            await screen.findByRole("link", {
                name: "Sign in to your organisation",
            }),
        ).toHaveAttribute("href", "/sign-in");
    });
});
