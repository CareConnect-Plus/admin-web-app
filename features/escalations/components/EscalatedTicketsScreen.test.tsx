import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import {
    ESCALATED_TICKETS_STUB,
    setEscalatedTicketsStub,
} from "@/features/escalations/stubs/escalatedTickets";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { EscalatedTicketsScreen } from "./EscalatedTicketsScreen";

// covers: spec 0027, Figma 4604:121441 (filled) and 4604:121535 (empty)

/** Twelve tickets, TCK-2001 to TCK-2012; only the last one is resolved. */
const TWELVE = Array.from({ length: 12 }, (_, i) => {
    const base = ESCALATED_TICKETS_STUB[0];
    return {
        ...base,
        ticket: {
            ...base.ticket,
            id: `stub-page-${i + 1}`,
            reference: `TCK-${2001 + i}`,
            status: i === 11 ? ("RESOLVED" as const) : ("OPEN" as const),
        },
    };
});

function renderScreen(searchParams = "") {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser("platform@careconnect.test")));
    render(
        <NuqsTestingAdapter hasMemory searchParams={searchParams}>
            <TestProviders store={store}>
                <EscalatedTicketsScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const refs = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        .map(link => link.textContent);
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

beforeEach(() => setEscalatedTicketsStub(ESCALATED_TICKETS_STUB));

describe("who can open escalated tickets", () => {
    it("opens for a Super Admin and never on the tenant portal", () => {
        const superAdmin = stubAdminUser("platform@careconnect.test");
        const tenantAdmin = stubAdminUser("owner@careconnect.test");
        const path = "/escalations/stub-tck-1044";
        const access = (admin: typeof superAdmin) =>
            resolveRouteAccess(path, admin.permissions, admin.portal);

        expect(access(superAdmin)).toBe("allow");
        expect(access(tenantAdmin)).toBe("deny");
        // Even with the permission, the tenant portal is refused.
        expect(
            resolveRouteAccess(path, ["SUPPORT_ESCALATION.read"], "TENANT"),
        ).toBe("deny");
        // And the tenant's own Support page stays closed to a Super Admin.
        expect(
            resolveRouteAccess("/support", superAdmin.permissions, "PLATFORM"),
        ).toBe("deny");
    });
});

describe("EscalatedTicketsScreen", () => {
    it("shows the figures and links each ticket to its page", () => {
        renderScreen();

        expect(figure("Total L3 tickets")).toHaveTextContent("5");
        expect(figure("SLA breached")).toHaveTextContent("2");
        expect(screen.getByText("2 breached • 0 due within 30m")).toBeVisible();
        expect(figure("At Risk (< 4h to SLA)")).toHaveTextContent("1");
        expect(figure("Resolved")).toHaveTextContent("3");

        const row = screen.getByRole("row", { name: /TCK-1044/ });
        expect(row).toHaveTextContent("Lagos HomeCare Specialists");
        expect(row).toHaveTextContent("L3: Confirmed bug");
        expect(row).toHaveTextContent("Chidinma Eze");
        expect(row).toHaveTextContent("In progress");
        expect(row).toHaveTextContent("SLA Breached (-2h 15m)");
        expect(screen.getByRole("link", { name: "TCK-1044" })).toHaveAttribute(
            "href",
            "/escalations/stub-tck-1044",
        );
        expect(screen.getByRole("row", { name: /TCK-1041/ })).toHaveTextContent(
            "Unassigned",
        );
    });

    it("filters by status tab, then by engineer", async () => {
        const user = renderScreen();

        await user.click(screen.getByRole("tab", { name: "Resolved" }));
        expect(refs()).toEqual(["TCK-1040", "TCK-1039", "TCK-1037"]);

        await user.click(screen.getByRole("button", { name: /Filters/ }));
        await user.click(
            await screen.findByRole("combobox", { name: /Assigned engineer/ }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Kemi Balogun" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply" }));
        expect(refs()).toEqual(["TCK-1039", "TCK-1037"]);
    });

    it("shows every breached deadline in danger text, and no other", () => {
        renderScreen();

        const deadline = (reference: string) =>
            within(
                screen.getByRole("row", { name: new RegExp(reference) }),
            ).getByText(/SLA|At Risk|remaining/);
        for (const reference of ["TCK-1044", "TCK-1043"])
            expect(deadline(reference)).toHaveClass("text-danger");
        for (const reference of ["TCK-1042", "TCK-1041", "TCK-1040"])
            expect(deadline(reference)).not.toHaveClass("text-danger");
    });

    it("pages ten tickets at a time and goes back to page 1 on a new tab", async () => {
        setEscalatedTicketsStub(TWELVE);
        const user = renderScreen();

        expect(refs()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeVisible();

        await user.click(screen.getByRole("button", { name: /Next/ }));
        expect(refs()).toEqual(["TCK-2011", "TCK-2012"]);
        expect(screen.getByText("Page 2 of 2")).toBeVisible();

        await user.click(screen.getByRole("button", { name: /Previous/ }));
        expect(refs()[0]).toBe("TCK-2001");

        await user.click(screen.getByRole("button", { name: /Next/ }));
        await user.click(screen.getByRole("tab", { name: "Open" }));
        expect(refs()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeVisible();
    });

    it("moves a page past the end back to the last page", async () => {
        setEscalatedTicketsStub(TWELVE);
        renderScreen("?page=9");

        expect(await screen.findByText("Page 2 of 2")).toBeVisible();
        expect(refs()).toEqual(["TCK-2011", "TCK-2012"]);
    });

    // jsdom has no layout, so this guards the classes that keep the tabs inside
    // the card on a phone. It does not measure the width.
    it("lets the status tabs scroll instead of widening the page", () => {
        renderScreen();

        expect(
            screen.getByRole("tablist").closest("[class*='max-w-full']"),
        ).toHaveClass(
            "**:data-[slot=tabs-list]:max-w-full",
            "**:data-[slot=tabs-list]:overflow-x-auto",
        );
    });

    it("shows the empty state when no ticket exists", () => {
        setEscalatedTicketsStub([]);
        renderScreen();

        expect(screen.getByText("No support ticket yet")).toBeVisible();
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(figure("Total L3 tickets")).toHaveTextContent("0");
    });
});
