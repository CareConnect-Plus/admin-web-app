import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
    withNuqsTestingAdapter,
    type UrlUpdateEvent,
} from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { RolesScreen } from "@/features/roles/components/RolesScreen";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0007 AC-1 (header, stat cards), AC-2 (tabs, search, page in
// the URL), AC-3 (cards), AC-4 (loading, empty, no results, errors), AC-16
// (Create Role hidden without configure)

const SYS = "/api/v1/admin/sys/roles";

async function signInAs(email: string, permissions?: Permission[]) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    const user = stubAdminUser(email);
    store.dispatch(login(permissions ? { ...user, permissions } : user));
}

function renderScreen(search = "") {
    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
    const Adapter = withNuqsTestingAdapter({
        searchParams: search,
        onUrlUpdate,
        hasMemory: true,
    });
    render(
        <Adapter>
            <TestProviders store={store}>
                <RolesScreen />
            </TestProviders>
        </Adapter>,
    );
    const lastUrl = () => onUrlUpdate.mock.calls.at(-1)?.[0];
    return { lastUrl };
}

const figure = (label: string) =>
    screen.getByText(label).closest("[data-slot=metric-card]") as HTMLElement;

describe("RolesScreen", () => {
    it("shows the header, the stat cards and a card per role", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Roles & Permissions",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText("Manage roles and control what users can access"),
        ).toBeInTheDocument();

        await waitFor(() =>
            expect(within(figure("Total Roles")).getByText("6")).toBeVisible(),
        );
        expect(within(figure("Assigned Users")).getByText("11")).toBeVisible();
        expect(within(figure("Active Roles")).getByText("5")).toBeVisible();

        const list = await screen.findByRole("list", { name: "Roles" });
        expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    });

    it("fills a card from the role, with avatars, +N and the view link", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen();

        const heading = await screen.findByRole("heading", {
            name: "Operations Admin",
        });
        const card = heading.closest("article") as HTMLElement;
        expect(within(card).getByText("Active")).toBeVisible();
        expect(
            within(card).getByText(
                "Seun Adesanya, Ola Rotimi, Bisi Ade and 1 more",
            ),
        ).toBeInTheDocument();
        expect(within(card).getByText("+1")).toBeVisible();
        expect(within(card).getByText("17 Nov 2026")).toBeVisible();
        expect(within(card).getByText("By Stub Platform Owner")).toBeVisible();
        expect(
            within(card).getByRole("link", {
                name: /View role: Operations Admin/,
            }),
        ).toHaveAttribute(
            "href",
            "/roles/20000000-0000-4000-8000-000000000002",
        );
    });

    it("says when no admins hold a role and leaves out a missing By line", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen();

        const billing = (
            await screen.findByRole("heading", { name: "Billing Analyst" })
        ).closest("article") as HTMLElement;
        expect(within(billing).getByText("No admins assigned")).toBeVisible();

        const lead = screen
            .getByRole("heading", { name: "Support Lead" })
            .closest("article") as HTMLElement;
        expect(within(lead).queryByText(/^By /)).not.toBeInTheDocument();
    });

    it("filters by tab and sends the status, writing the tab to the URL", async () => {
        await signInAs("platform@careconnect.test");
        const user = userEvent.setup();
        const { lastUrl } = renderScreen();
        await screen.findByRole("heading", { name: "Support Admin" });

        await user.click(screen.getByRole("tab", { name: "Inactive" }));

        await waitFor(() =>
            expect(
                screen.queryByRole("heading", { name: "Platform Owner" }),
            ).not.toBeInTheDocument(),
        );
        expect(
            screen.getByRole("heading", { name: "Support Admin" }),
        ).toBeVisible();
        expect(lastUrl()?.queryString).toContain("tab=inactive");
    });

    it("searches on Apply, shows the count badge, and keeps the search in the URL", async () => {
        await signInAs("platform@careconnect.test");
        const user = userEvent.setup();
        const { lastUrl } = renderScreen();
        await screen.findByRole("heading", { name: "Platform Owner" });

        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.type(
            screen.getByRole("searchbox", { name: "Search roles" }),
            "tickets{Enter}",
        );

        await waitFor(() =>
            expect(
                screen.queryByRole("heading", { name: "Platform Owner" }),
            ).not.toBeInTheDocument(),
        );
        expect(
            screen.getByRole("heading", { name: "Support Admin" }),
        ).toBeVisible();
        expect(lastUrl()?.queryString).toContain("search=tickets");
        // The count badge reads "Filters, 1 active" to screen readers.
        const filtersButton = screen.getByText(
            (_, element) =>
                element?.tagName === "BUTTON" &&
                element.textContent === "Filters, 1 active",
        );
        expect(filtersButton).toBeVisible();
    });

    it("shows no results with Clear search, which resets the search and tab", async () => {
        await signInAs("platform@careconnect.test");
        const user = userEvent.setup();
        const { lastUrl } = renderScreen("?tab=active&search=zzz");

        await user.click(
            await screen.findByRole("button", { name: "Clear search" }),
        );

        expect(
            await screen.findByRole("heading", { name: "Support Admin" }),
        ).toBeVisible();
        expect(lastUrl()?.queryString).toBe("");
    });

    it("shows the empty panel with Create Role when there are no roles", async () => {
        await signInAs("platform@careconnect.test");
        getMockStore().roles.PLATFORM = [];
        renderScreen();

        expect(await screen.findByText("No roles yet")).toBeVisible();
        expect(
            screen.getAllByRole("link", { name: "Create Role" }),
        ).toHaveLength(2);
        expect(within(figure("Total Roles")).getByText("0")).toBeVisible();
    });

    it("keeps the paging row on a single page, both ends blocked", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen();
        await screen.findByRole("list", { name: "Roles" });

        const nav = screen.getByRole("navigation", { name: "Roles pages" });
        expect(nav).toHaveTextContent("Page 1 of 1");
        for (const name of ["Previous", "Next"]) {
            expect(within(nav).getByRole("button", { name })).toHaveAttribute(
                "aria-disabled",
                "true",
            );
        }
    });

    it("keeps the paging row under the empty panel", async () => {
        await signInAs("platform@careconnect.test");
        getMockStore().roles.PLATFORM = [];
        renderScreen();

        expect(await screen.findByText("No roles yet")).toBeVisible();
        expect(
            screen.getByRole("navigation", { name: "Roles pages" }),
        ).toHaveTextContent("Page 1 of 1");
    });

    it("hides Create Role from an admin who may only view access settings", async () => {
        await signInAs("anyone@careconnect.test", ["ACCESS_MANAGEMENT.read"]);
        getMockStore().roles.TENANT = [];
        renderScreen();

        expect(await screen.findByText("No roles yet")).toBeVisible();
        expect(
            screen.queryByRole("link", { name: "Create Role" }),
        ).not.toBeInTheDocument();
    });

    it("shows a dash, not 0, for a figure the summary lacks", async () => {
        await signInAs("platform@careconnect.test");
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        server.use(
            http.get(apiUrl(`${SYS}/summary`), () =>
                HttpResponse.json({ totalRoles: 5, activeRoles: 4 }),
            ),
        );
        renderScreen();

        await waitFor(() =>
            expect(within(figure("Total Roles")).getByText("5")).toBeVisible(),
        );
        const assigned = figure("Assigned Users");
        expect(within(assigned).getByText("–")).toBeVisible();
        expect(within(assigned).getByText("Not available")).toBeInTheDocument();
        expect(within(assigned).queryByText("0")).not.toBeInTheDocument();
        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining('"assignedUsers"'),
        );
        warn.mockRestore();
    });

    it("shows Retry in the failed block only", async () => {
        await signInAs("platform@careconnect.test");
        server.use(
            http.get(apiUrl(SYS), () =>
                HttpResponse.json(
                    { error: "INTERNAL", message: "Server error" },
                    { status: 500 },
                ),
            ),
        );
        renderScreen();

        expect(
            await screen.findByRole("button", { name: "Retry" }),
        ).toBeVisible();
        expect(screen.getAllByRole("button", { name: "Retry" })).toHaveLength(
            1,
        );
        await waitFor(() =>
            expect(within(figure("Total Roles")).getByText("6")).toBeVisible(),
        );
    });
});
