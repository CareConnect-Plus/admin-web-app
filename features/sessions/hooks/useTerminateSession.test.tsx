import * as React from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { sessionsApi } from "@/features/sessions/api/sessionsApi";
import { sessionsKeys } from "@/features/sessions/api/sessionsQueries";
import { useTerminateSession } from "@/features/sessions/hooks/useTerminateSession";
import type { SessionDetail } from "@/features/sessions/types";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { createTestQueryClient, TestProviders } from "@/lib/test/TestProviders";
import { notify } from "@/lib/notify";
import { stubAdminUser, stubMe } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0008 AC-11 (the dialog opens from Terminate), AC-12 (confirm
// terminates, sets the ended session in the cache, shows the Figma toast),
// AC-17 (409 SESSION_NOT_ACTIVE, 409 CANNOT_TERMINATE_OWN_SESSION, 404, and
// any other failure keeps the dialog open with an error toast)

const PLATFORM_EMAIL = "platform@careconnect.test";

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
    return page.items.find(row => !row.current)!;
}

function setup(sessionId: string) {
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
        <TestProviders store={store} queryClient={queryClient}>
            {children}
        </TestProviders>
    );
    const view = renderHook(() => useTerminateSession(sessionId), { wrapper });
    return { ...view, queryClient };
}

const detailKey = (sessionId: string) =>
    sessionsKeys.detail("PLATFORM", sessionId);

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

describe("useTerminateSession: the dialog (AC-11)", () => {
    it("starts closed and opens on Terminate", () => {
        const { result } = setup("SES-1");
        expect(result.current.confirmDialog.open).toBe(false);

        act(() => result.current.onTerminate());

        expect(result.current.confirmDialog.open).toBe(true);
    });

    it("closes through onOpenChange, as Cancel does", () => {
        const { result } = setup("SES-1");
        act(() => result.current.onTerminate());

        act(() => result.current.confirmDialog.onOpenChange(false));

        expect(result.current.confirmDialog.open).toBe(false);
    });
});

describe("useTerminateSession: confirm (AC-12)", () => {
    it("ends the session, caches it as terminated and shows the Figma toast", async () => {
        const target = await someoneElsesActiveSession();
        const { result, queryClient } = setup(target.sessionId);

        await act(() => result.current.confirmDialog.onConfirm());

        expect(
            queryClient.getQueryData<SessionDetail>(
                detailKey(target.sessionId),
            ),
        ).toMatchObject({ status: "TERMINATED" });
        expect(success).toHaveBeenCalledWith(
            "Session terminated successfully",
            "The user's session has been ended. They will need to sign in again to continue.",
        );
        expect(error).not.toHaveBeenCalled();
    });
});

describe("useTerminateSession: failures (AC-17)", () => {
    it("on 409 SESSION_NOT_ACTIVE shows the info toast, resolves so the dialog closes, and refetches details", async () => {
        const target = await someoneElsesActiveSession();
        await sessionsApi.terminate(target.sessionId);
        const { result, queryClient } = setup(target.sessionId);
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        await expect(
            act(() => result.current.confirmDialog.onConfirm()),
        ).resolves.toBeUndefined();

        expect(info).toHaveBeenCalledWith("This session has already ended.");
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: detailKey(target.sessionId),
        });
        expect(success).not.toHaveBeenCalled();
    });

    it("on 409 CANNOT_TERMINATE_OWN_SESSION shows the error toast, resolves and refetches details", async () => {
        const own = stubMe(PLATFORM_EMAIL).sessionId;
        const { result, queryClient } = setup(own);
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        await expect(
            act(() => result.current.confirmDialog.onConfirm()),
        ).resolves.toBeUndefined();

        expect(error).toHaveBeenCalledWith("You cannot end your own session.");
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: detailKey(own),
        });
        expect(success).not.toHaveBeenCalled();
    });

    it("on 404 drops the cached session so the not found panel shows", async () => {
        const { result, queryClient } = setup("SES-NOPE");
        queryClient.setQueryData(detailKey("SES-NOPE"), { status: "ACTIVE" });

        await act(() => result.current.confirmDialog.onConfirm());

        expect(queryClient.getQueryData(detailKey("SES-NOPE"))).toBeUndefined();
        expect(error).not.toHaveBeenCalled();
        expect(success).not.toHaveBeenCalled();
    });

    it("on any other failure shows Could not terminate session and throws, so the dialog stays open", async () => {
        const target = await someoneElsesActiveSession();
        server.use(
            http.post(
                apiUrl(
                    `/api/v1/admin/sys/sessions/${target.sessionId}/terminate`,
                ),
                () => HttpResponse.error(),
            ),
        );
        const { result } = setup(target.sessionId);

        await expect(
            act(() => result.current.confirmDialog.onConfirm()),
        ).rejects.toMatchObject({ code: "NETWORK" });

        expect(error).toHaveBeenCalledWith(
            "Could not terminate session",
            expect.any(String),
        );
        expect(success).not.toHaveBeenCalled();
    });
});
