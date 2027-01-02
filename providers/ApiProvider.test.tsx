import * as React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { selectUser } from "@/features/auth/reducer/authSlice";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

const worker = vi.hoisted(() => ({ start: vi.fn() }));
vi.mock("@/mocks/browser", () => ({ worker }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: vi.fn() }),
}));

import { ApiProvider, resetApiProviderForTests } from "./ApiProvider";

// covers: spec 0006 AC-7 (reload restore: one refresh under Strict Mode,
// network failure keeps the token and offers Retry, 401 signs out), AC-17
// (the worker starts once before the app renders)

const EMAIL = "platform@careconnect.test";
const REFRESH = apiUrl("/api/v1/admin/auth/refresh");

function storeSession(
    refreshToken = createMockToken("refresh", EMAIL),
    refreshExpiresAt = "2099-01-01T00:00:00Z",
) {
    window.sessionStorage.setItem(
        "cc.session",
        JSON.stringify({ refreshToken, refreshExpiresAt, sessionId: "s" }),
    );
}

function countRefreshes() {
    const calls = { count: 0 };
    server.use(
        http.post(REFRESH, () => {
            calls.count += 1;
        }),
    );
    return calls;
}

function renderApp() {
    const store = configureStore({ reducer: { auth: authReducer } });
    render(
        <React.StrictMode>
            <TestProviders store={store}>
                <ApiProvider>
                    <p>The app</p>
                </ApiProvider>
            </TestProviders>
        </React.StrictMode>,
    );
    return store;
}

beforeEach(() => {
    resetApiProviderForTests();
    worker.start.mockReset().mockResolvedValue(undefined);
});

describe("ApiProvider", () => {
    it("starts the mock worker once, quietly, before rendering the app", async () => {
        renderApp();

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(worker.start).toHaveBeenCalledTimes(1);
        expect(worker.start).toHaveBeenCalledWith(
            expect.objectContaining({ quiet: true }),
        );
    });

    // covers: spec 0006 AC-24
    it("logs which groups the mocks answer, once the worker is ready", async () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});

        renderApp();

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(
            "MSW is answering: auth, roles, sessions, patients, visits, pickers, tenants, plans, billingRates, renewals, clinical, finance, staff, platformDashboard, support, messages, admins, profile, compliance, monitoring, reports, organization, announcements, training, platformSettings. Real: none.",
        );
        info.mockRestore();
    });

    it("logs nothing when the worker cannot start", async () => {
        const info = vi.spyOn(console, "info").mockImplementation(() => {});
        worker.start.mockRejectedValue(new Error("needs https"));

        renderApp();

        expect(
            await screen.findByText("Mock mode could not start"),
        ).toBeInTheDocument();
        expect(info).not.toHaveBeenCalled();
        info.mockRestore();
    });

    it("shows the loader while it checks", () => {
        renderApp();

        expect(screen.queryByText("The app")).not.toBeInTheDocument();
    });

    it("renders the app signed out with no stored session, and never refreshes", async () => {
        const refreshes = countRefreshes();

        const store = renderApp();

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(refreshes.count).toBe(0);
    });

    it("restores a stored session with exactly one refresh under Strict Mode", async () => {
        storeSession();
        const refreshes = countRefreshes();

        const store = renderApp();

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(refreshes.count).toBe(1);
        expect(selectUser(store.getState())?.email).toBe(EMAIL);
    });

    it("drops a stored session past its expiry without calling the server", async () => {
        storeSession(undefined, "2000-01-01T00:00:00Z");
        const refreshes = countRefreshes();

        const store = renderApp();

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(refreshes.count).toBe(0);
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(window.sessionStorage.getItem("cc.session")).toBeNull();
    });

    it("offers Retry and keeps the refresh token when the network fails", async () => {
        storeSession();
        server.use(http.post(REFRESH, () => HttpResponse.error()));

        renderApp();

        expect(
            await screen.findByText("We couldn't restore your session"),
        ).toBeInTheDocument();
        expect(screen.queryByText("The app")).not.toBeInTheDocument();
        expect(window.sessionStorage.getItem("cc.session")).not.toBeNull();
    });

    it("restores the session when Retry works", async () => {
        const user = userEvent.setup();
        storeSession();
        server.use(
            http.post(REFRESH, () => HttpResponse.error(), { once: true }),
        );
        const store = renderApp();
        await screen.findByText("We couldn't restore your session");

        await user.click(screen.getByRole("button", { name: "Retry" }));

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(store.getState().auth.isAuthenticated).toBe(true);
    });

    it("clears the token and renders signed out when the refresh gets 401", async () => {
        storeSession("revoked-refresh-token");

        const store = renderApp();

        expect(await screen.findByText("The app")).toBeInTheDocument();
        expect(store.getState().auth.isAuthenticated).toBe(false);
        expect(window.sessionStorage.getItem("cc.session")).toBeNull();
    });

    it("shows the mock mode error with Retry when the worker cannot start", async () => {
        worker.start.mockRejectedValue(new Error("needs https"));

        renderApp();

        expect(
            await screen.findByText("Mock mode could not start"),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Retry" }),
        ).toBeInTheDocument();
    });
});
