import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { mockEscalatedId } from "@/mocks/fixtures/support";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { EscalatedTicketsScreen } from "./EscalatedTicketsScreen";

// covers: spec 0027, Figma 4604:121441 (filled) and 4604:121535 (empty)

/** Twelve tickets, TCK-2001 to TCK-2012; only the last one is resolved. */
function seedTwelve() {
    const { support } = getMockStore();
    const base = support.escalated[0];
    support.escalated = Array.from({ length: 12 }, (_, i) => ({
        ...base,
        ticket: {
            ...base.ticket,
            id: mockEscalatedId(2001 + i),
            reference: `TCK-${2001 + i}`,
            status: i === 11 ? ("RESOLVED" as const) : ("OPEN" as const),
        },
    }));
}

async function renderScreen(search = "") {
    const user = await renderPatients(<EscalatedTicketsScreen />, {
        search,
        email: "platform@careconnect.test",
    });
    await settled();
    return user;
}

const refs = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        .map(link => link.textContent);
const showsRefs = (...wanted: string[]) =>
    waitFor(() => expect(refs()).toEqual(wanted));
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

describe("who can open escalated tickets", () => {
    it("opens for a Super Admin and never on the tenant portal", () => {
        const superAdmin = stubAdminUser("platform@careconnect.test");
        const tenantAdmin = stubAdminUser("owner@careconnect.test");
        const path = "/escalations/some-id";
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
    it("shows the API's figures and links each ticket to its page", async () => {
        await renderScreen();

        expect(figure("Total L3 tickets")).toHaveTextContent("5");
        expect(figure("SLA breached")).toHaveTextContent("2");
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
            `/escalations/${mockEscalatedId(1044)}`,
        );
        expect(screen.getByRole("row", { name: /TCK-1041/ })).toHaveTextContent(
            "Unassigned",
        );
    });

    it("filters by status tab, then by an active engineer", async () => {
        const user = await renderScreen();

        await user.click(screen.getByRole("tab", { name: "Resolved" }));
        await showsRefs("TCK-1040", "TCK-1039", "TCK-1037");

        await user.click(screen.getByRole("button", { name: /Filters/ }));
        await user.click(await screen.findByLabelText("Assigned engineer"));
        await screen.findByRole("option", { name: "Kemi Balogun" });
        // A suspended admin cannot hold a ticket.
        expect(
            screen.queryByRole("option", { name: "Tobi Adewale" }),
        ).not.toBeInTheDocument();
        await user.click(screen.getByRole("option", { name: "Kemi Balogun" }));
        await user.click(screen.getByRole("button", { name: "Apply" }));
        await showsRefs("TCK-1039", "TCK-1037");
    });

    it("searches with the other filters, all from the URL", async () => {
        const user = await renderScreen("?tab=resolved&search=payslip");
        await showsRefs("TCK-1039");
        const box = screen.getByRole("searchbox", { name: "Search tickets" });
        expect(box).toHaveValue("payslip");
        // The search has its own box, so the Filters button does not count it.
        expect(
            screen.getByRole("button", { name: "Filters" }),
        ).toBeInTheDocument();

        await user.clear(box);
        await showsRefs("TCK-1040", "TCK-1039", "TCK-1037");
        await user.type(box, "nothing like this");
        await user.click(
            await screen.findByRole("button", { name: "Clear filters" }),
        );
        expect(box).toHaveValue("");
        await waitFor(() => expect(refs()).toHaveLength(8));
    });

    it("names an engineer who is not in the list, and clears them", async () => {
        const user = await renderScreen("?engineer=gone");
        expect(await screen.findByText(/No results match/)).toBeVisible();
        await user.click(screen.getByRole("button", { name: /Filters/ }));
        const field = await screen.findByLabelText("Assigned engineer");
        await waitFor(() =>
            expect(field).toHaveTextContent("Unknown engineer"),
        );
        await user.click(screen.getByRole("button", { name: "Reset" }));
        await waitFor(() => expect(refs()).toHaveLength(8));
    });

    it("shows every breached deadline in danger text, and no other", async () => {
        await renderScreen();

        const deadline = (reference: string) =>
            within(
                screen.getByRole("row", { name: new RegExp(reference) }),
            ).getByText(/SLA|At Risk|remaining/);
        for (const reference of ["TCK-1044", "TCK-1043"])
            expect(deadline(reference)).toHaveClass("text-danger");
        for (const reference of ["TCK-1042", "TCK-1041", "TCK-1040"])
            expect(deadline(reference)).not.toHaveClass("text-danger");
    });

    it("pages ten at a time and goes back to page 1 on a new tab", async () => {
        seedTwelve();
        const user = await renderScreen();

        expect(refs()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeVisible();

        await user.click(screen.getByRole("button", { name: /Next/ }));
        await showsRefs("TCK-2011", "TCK-2012");

        await user.click(screen.getByRole("tab", { name: "Open" }));
        await waitFor(() => expect(refs()).toHaveLength(10));
        expect(screen.getByText("Page 1 of 2")).toBeVisible();
    });

    it("moves a page past the end back to the last page", async () => {
        seedTwelve();
        await renderScreen("?page=9");

        expect(await screen.findByText("Page 2 of 2")).toBeVisible();
        await showsRefs("TCK-2011", "TCK-2012");
    });

    // jsdom has no layout, so this guards the classes that keep the tabs inside
    // the card on a phone. It does not measure the width.
    it("lets the status tabs scroll instead of widening the page", async () => {
        await renderScreen();

        expect(
            screen.getByRole("tablist").closest("[class*='max-w-full']"),
        ).toHaveClass(
            "**:data-[slot=tabs-list]:max-w-full",
            "**:data-[slot=tabs-list]:overflow-x-auto",
        );
    });

    it("shows the empty state when no ticket exists", async () => {
        getMockStore().support.escalated = [];
        await renderScreen();

        expect(await screen.findByText("No support ticket yet")).toBeVisible();
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(figure("Total L3 tickets")).toHaveTextContent("0");
    });

    it("offers a retry when the figures or the tickets fail", async () => {
        server.use(
            http.get("*/sys/support/tickets*", () =>
                HttpResponse.json(
                    { error: "OOPS", message: "Server words" },
                    { status: 500 },
                ),
            ),
            http.get("*/sys/support/tickets/summary", () =>
                HttpResponse.json(
                    { error: "OOPS", message: "Server words" },
                    { status: 500 },
                ),
            ),
        );
        await renderScreen();
        expect(
            await screen.findByText("Could not load the ticket figures"),
        ).toBeVisible();
        expect(
            screen.getAllByRole("button", { name: /retry|try again/i }),
        ).toHaveLength(2);
    });
});
