import * as React from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { sessionsApi } from "@/features/sessions/api/sessionsApi";
import { sessionsKeys } from "@/features/sessions/api/sessionsQueries";
import {
    isTimeoutDirty,
    sessionTimeoutSchema,
    timeoutRangeMessage,
    toTimeoutValues,
    useSessionTimeoutController,
} from "@/features/sessions/hooks/useSessionTimeoutController";
import type { SessionDetail } from "@/features/sessions/types";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { createTestQueryClient, TestProviders } from "@/lib/test/TestProviders";
import { notify } from "@/lib/notify";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0008 AC-13 (the form opens from the server's session and keeps
// the typed minutes across radios), AC-14 (5 to 720 whole minutes only under
// Override, the dirty rule, the request body, the toast, the ended response,
// INVALID_TIMEOUT on the field), AC-17 (409 SESSION_NOT_ACTIVE, 404, other
// failures)

const PLATFORM_EMAIL = "platform@careconnect.test";

const session = (over: Partial<SessionDetail> = {}) =>
    ({
        sessionId: "SES-1",
        status: "ACTIVE",
        idleTimeoutMinutes: 30,
        idleTimeoutOverridden: false,
        defaultIdleTimeoutMinutes: 30,
        ...over,
    }) as SessionDetail;

describe("timeoutRangeMessage", () => {
    it("reads the 5 to 720 limits by default", () => {
        expect(timeoutRangeMessage()).toBe(
            "Enter a timeout between 5 and 720 minutes.",
        );
    });

    it("uses the range it is given", () => {
        expect(timeoutRangeMessage(10, 60)).toBe(
            "Enter a timeout between 10 and 60 minutes.",
        );
    });
});

describe("sessionTimeoutSchema (AC-14)", () => {
    const valid = (minutes: string, mode = "override") =>
        sessionTimeoutSchema.isValidSync({ mode, minutes });

    it.each(["5", "60", "720", " 60 "])("accepts %j under Override", value => {
        expect(valid(value)).toBe(true);
    });

    it.each(["4", "721", "12.5", "", "abc", "-10", "1e2"])(
        "refuses %j under Override",
        value => {
            expect(valid(value)).toBe(false);
        },
    );

    it("puts the range message on the field", async () => {
        await expect(
            sessionTimeoutSchema.validateAt("minutes", {
                mode: "override",
                minutes: "4",
            }),
        ).rejects.toThrow("Enter a timeout between 5 and 720 minutes.");
    });

    it("does not check the minutes under Platform default", () => {
        expect(valid("4", "default")).toBe(true);
        expect(valid("", "default")).toBe(true);
    });
});

describe("toTimeoutValues (AC-13)", () => {
    it("opens on Platform default when the session is not overridden", () => {
        expect(toTimeoutValues(session())).toEqual({
            mode: "default",
            minutes: "30",
        });
    });

    it("opens on Override with the session's minutes when it is", () => {
        expect(
            toTimeoutValues(
                session({
                    idleTimeoutOverridden: true,
                    idleTimeoutMinutes: 60,
                }),
            ),
        ).toEqual({ mode: "override", minutes: "60" });
    });
});

describe("isTimeoutDirty (AC-14)", () => {
    it("is clean when the form matches the server", () => {
        expect(
            isTimeoutDirty({ mode: "default", minutes: "30" }, session()),
        ).toBe(false);
    });

    it("ignores the minutes under Platform default", () => {
        expect(
            isTimeoutDirty({ mode: "default", minutes: "90" }, session()),
        ).toBe(false);
    });

    it("counts Override with the default's own number as a change", () => {
        expect(
            isTimeoutDirty({ mode: "override", minutes: "30" }, session()),
        ).toBe(true);
    });

    it("counts new minutes under Override as a change, ignoring spaces", () => {
        const overridden = session({
            idleTimeoutOverridden: true,
            idleTimeoutMinutes: 60,
        });

        expect(
            isTimeoutDirty({ mode: "override", minutes: " 60 " }, overridden),
        ).toBe(false);
        expect(
            isTimeoutDirty({ mode: "override", minutes: "90" }, overridden),
        ).toBe(true);
    });

    it("counts going back to Platform default as a change", () => {
        expect(
            isTimeoutDirty(
                { mode: "default", minutes: "60" },
                session({
                    idleTimeoutOverridden: true,
                    idleTimeoutMinutes: 60,
                }),
            ),
        ).toBe(true);
    });
});

describe("useSessionTimeoutController", () => {
    async function signInAs(email: string) {
        setSession(
            await authApi.refresh({
                refreshToken: createMockToken("refresh", email),
            }),
        );
        store.dispatch(login(stubAdminUser(email)));
    }

    async function someoneElsesActiveSession() {
        const page = await sessionsApi.list({
            status: "ACTIVE",
            page: 0,
            size: 10,
        });
        return sessionsApi.detail(
            page.items.find(row => !row.current)!.sessionId,
        );
    }

    function setup(detail: SessionDetail) {
        const queryClient = createTestQueryClient();
        const wrapper = ({ children }: { children: React.ReactNode }) => (
            <TestProviders store={store} queryClient={queryClient}>
                {children}
            </TestProviders>
        );
        const view = renderHook(() => useSessionTimeoutController(detail), {
            wrapper,
        });
        return { ...view, queryClient };
    }

    async function choose(
        result: { current: ReturnType<typeof useSessionTimeoutController> },
        values: { mode?: "default" | "override"; minutes?: string },
    ) {
        await act(async () => {
            if (values.mode) {
                await result.current.formik.setFieldValue("mode", values.mode);
            }
            if (values.minutes !== undefined) {
                await result.current.formik.setFieldValue(
                    "minutes",
                    values.minutes,
                );
            }
        });
    }

    async function submit(result: {
        current: ReturnType<typeof useSessionTimeoutController>;
    }) {
        await act(() => result.current.formik.submitForm());
    }

    let success: ReturnType<typeof vi.spyOn>;
    let info: ReturnType<typeof vi.spyOn>;
    let error: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
        success = vi.spyOn(notify, "success").mockImplementation(() => "");
        info = vi.spyOn(notify, "info").mockImplementation(() => "");
        error = vi.spyOn(notify, "error").mockImplementation(() => "");
        await signInAs(PLATFORM_EMAIL);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        store.dispatch(logout());
    });

    it("opens clean, from the server's session (AC-13, AC-14)", async () => {
        const detail = await someoneElsesActiveSession();
        const { result } = setup(detail);

        expect(result.current.formik.values).toEqual(toTimeoutValues(detail));
        expect(result.current.dirty).toBe(false);
        expect(result.current.isLoading).toBe(false);
    });

    it("keeps the typed minutes when switching to Platform default and back (AC-13)", async () => {
        const { result } = setup(await someoneElsesActiveSession());

        await choose(result, { mode: "override", minutes: "60" });
        await choose(result, { mode: "default" });
        await choose(result, { mode: "override" });

        expect(result.current.formik.values.minutes).toBe("60");
    });

    it("saves 60 minutes, shows the toast and resets to clean (AC-14)", async () => {
        const detail = await someoneElsesActiveSession();
        const { result, queryClient } = setup(detail);
        let body: unknown;
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "PATCH") body = await request.clone().json();
        });

        await choose(result, { mode: "override", minutes: "60" });
        await submit(result);

        expect(body).toEqual({ idleTimeoutMinutes: 60 });
        expect(success).toHaveBeenCalledWith(
            "Session timeout updated",
            "This session now signs out after 60 minutes of inactivity.",
        );
        expect(result.current.formik.values).toEqual({
            mode: "override",
            minutes: "60",
        });
        expect(
            queryClient.getQueryData<SessionDetail>(
                sessionsKeys.detail("PLATFORM", detail.sessionId),
            ),
        ).toMatchObject({
            idleTimeoutMinutes: 60,
            idleTimeoutOverridden: true,
        });
        server.events.removeAllListeners();
    });

    it("sends null for Platform default (AC-14)", async () => {
        const detail = await someoneElsesActiveSession();
        await sessionsApi.timeout(detail.sessionId, 60);
        const overridden = await sessionsApi.detail(detail.sessionId);
        const { result } = setup(overridden);
        let body: unknown;
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "PATCH") body = await request.clone().json();
        });

        await choose(result, { mode: "default" });
        await submit(result);

        expect(body).toEqual({ idleTimeoutMinutes: null });
        expect(success).toHaveBeenCalledWith(
            "Session timeout updated",
            `This session now signs out after ${overridden.defaultIdleTimeoutMinutes} minutes of inactivity.`,
        );
        server.events.removeAllListeners();
    });

    it("refuses to send minutes out of range and shows the message on the field (AC-14)", async () => {
        const patch = vi.fn();
        server.events.on("request:start", ({ request }) => {
            if (request.method === "PATCH") patch();
        });
        const { result } = setup(await someoneElsesActiveSession());

        await choose(result, { mode: "override", minutes: "721" });
        await submit(result);

        expect(patch).not.toHaveBeenCalled();
        expect(result.current.formik.errors.minutes).toBe(
            "Enter a timeout between 5 and 720 minutes.",
        );
        server.events.removeAllListeners();
    });

    it("puts the server's range from INVALID_TIMEOUT details on the field (AC-14)", async () => {
        const detail = await someoneElsesActiveSession();
        server.use(
            http.patch(
                apiUrl(
                    `/api/v1/admin/sys/sessions/${detail.sessionId}/timeout`,
                ),
                () =>
                    HttpResponse.json(
                        {
                            error: "INVALID_TIMEOUT",
                            message: "Out of range.",
                            details: { min: 10, max: 60 },
                        },
                        { status: 400 },
                    ),
            ),
        );
        const { result } = setup(detail);

        await choose(result, { mode: "override", minutes: "90" });
        await submit(result);

        await waitFor(() =>
            expect(result.current.formik.errors.minutes).toBe(
                "Enter a timeout between 10 and 60 minutes.",
            ),
        );
        expect(result.current.formik.touched.minutes).toBe(true);
        expect(success).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
    });

    it("falls back to 5 and 720 when INVALID_TIMEOUT has no details (AC-14)", async () => {
        const detail = await someoneElsesActiveSession();
        server.use(
            http.patch(
                apiUrl(
                    `/api/v1/admin/sys/sessions/${detail.sessionId}/timeout`,
                ),
                () =>
                    HttpResponse.json(
                        { error: "INVALID_TIMEOUT", message: "Out of range." },
                        { status: 400 },
                    ),
            ),
        );
        const { result } = setup(detail);

        await choose(result, { mode: "override", minutes: "90" });
        await submit(result);

        await waitFor(() =>
            expect(result.current.formik.errors.minutes).toBe(
                "Enter a timeout between 5 and 720 minutes.",
            ),
        );
    });

    it("shows no success toast when the saved session has already ended (AC-14)", async () => {
        const detail = await someoneElsesActiveSession();
        server.use(
            http.patch(
                apiUrl(
                    `/api/v1/admin/sys/sessions/${detail.sessionId}/timeout`,
                ),
                () =>
                    HttpResponse.json({
                        ...detail,
                        status: "EXPIRED",
                        idleTimeoutMinutes: 60,
                        idleTimeoutOverridden: true,
                    }),
            ),
        );
        const { result, queryClient } = setup(detail);

        await choose(result, { mode: "override", minutes: "60" });
        await submit(result);

        expect(success).not.toHaveBeenCalled();
        expect(
            queryClient.getQueryData<SessionDetail>(
                sessionsKeys.detail("PLATFORM", detail.sessionId),
            ),
        ).toMatchObject({ status: "EXPIRED" });
    });

    it("on 409 SESSION_NOT_ACTIVE shows the info toast and refetches details (AC-17)", async () => {
        const detail = await someoneElsesActiveSession();
        await sessionsApi.terminate(detail.sessionId);
        const { result, queryClient } = setup(detail);
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        await choose(result, { mode: "override", minutes: "60" });
        await submit(result);

        expect(info).toHaveBeenCalledWith("This session has already ended.");
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: sessionsKeys.detail("PLATFORM", detail.sessionId),
        });
        expect(success).not.toHaveBeenCalled();
    });

    it("on 404 drops the cached session so the not found panel shows (AC-17)", async () => {
        const { result, queryClient } = setup(
            session({ sessionId: "SES-NOPE" }),
        );
        const key = sessionsKeys.detail("PLATFORM", "SES-NOPE");
        queryClient.setQueryData(key, session({ sessionId: "SES-NOPE" }));

        await choose(result, { mode: "override", minutes: "60" });
        await submit(result);

        expect(queryClient.getQueryData(key)).toBeUndefined();
        expect(error).not.toHaveBeenCalled();
    });

    it("on any other failure shows Could not update timeout (AC-17)", async () => {
        const detail = await someoneElsesActiveSession();
        server.use(
            http.patch(
                apiUrl(
                    `/api/v1/admin/sys/sessions/${detail.sessionId}/timeout`,
                ),
                () => HttpResponse.error(),
            ),
        );
        const { result } = setup(detail);

        await choose(result, { mode: "override", minutes: "60" });
        await submit(result);

        expect(error).toHaveBeenCalledWith(
            "Could not update timeout",
            expect.any(String),
        );
        expect(success).not.toHaveBeenCalled();
    });
});
