import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import {
    ESCALATED_TICKETS_STUB,
    setEscalatedTicketsStub,
} from "@/features/escalations/stubs/escalatedTickets";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { EscalatedTicketDetailScreen } from "./EscalatedTicketDetailScreen";

// covers: spec 0027, Figma 4604:121583 (open), 4604:121668 (in progress),
// 4604:121755 (resolved) and the assign, reassign and resolve dialogs

const notFound = vi.hoisted(() =>
    vi.fn(() => {
        throw new Error("NOT_FOUND");
    }),
);
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    notFound,
}));

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const IN_PROGRESS = "stub-tck-1044";
const UNASSIGNED = "stub-tck-1041";
const RESOLVED = "stub-tck-1039";

function renderScreen(ticketId: string, admin: AdminUser = SUPER_ADMIN) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <TestProviders store={store}>
            <EscalatedTicketDetailScreen ticketId={ticketId} />
        </TestProviders>,
    );
    return userEvent.setup();
}

const button = (name: string) => screen.getByRole("button", { name });
const value = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const newestEntry = () =>
    within(screen.getByRole("region", { name: "Audit Log" })).getAllByRole(
        "listitem",
    )[0];

beforeEach(() => setEscalatedTicketsStub(ESCALATED_TICKETS_STUB));

describe("EscalatedTicketDetailScreen", () => {
    it("shows the ticket's details and audit log", () => {
        renderScreen(IN_PROGRESS);

        expect(
            screen.getByRole("heading", { level: 1, name: "TCK-1044" }),
        ).toBeVisible();
        expect(value("Originating tenant")).toHaveTextContent(
            "Lagos HomeCare Specialists (Ten-1001)",
        );
        expect(value("Escalated by")).toHaveTextContent("L2 Support Desk");
        expect(value("SLA status")).toHaveTextContent("Breached by 2h 15m");
        expect(value("Assigned agent")).toHaveTextContent("Chidinma Eze");
        expect(newestEntry()).toHaveTextContent("SLA Threshold Breached");
        expect(button("Reassign Agent")).toBeVisible();
        expect(button("Resolve Ticket")).toBeVisible();
    });

    // jsdom has no layout, so this guards the class that lets the buttons wrap
    // on a phone. It does not measure the width.
    it("lets the action buttons wrap inside the page", () => {
        renderScreen(UNASSIGNED);

        expect(button("Start Progress").closest("header")).toHaveClass(
            "[&>div>div:last-child]:shrink",
        );
        expect(button("Start Progress").parentElement).toHaveClass("flex-wrap");
    });

    it("starts an unassigned ticket, assigns it to you and moves focus", async () => {
        const user = renderScreen(UNASSIGNED);
        expect(value("Assigned agent")).toHaveTextContent("Unassigned");

        await user.click(button("Start Progress"));

        expect(
            await screen.findByRole("button", { name: "Resolve Ticket" }),
        ).toBeVisible();
        expect(value("Assigned agent")).toHaveTextContent(SUPER_ADMIN.fullName);
        expect(newestEntry()).toHaveTextContent("Progress started");
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });

    it("assigns an agent with a note, leaving the status alone", async () => {
        const user = renderScreen(UNASSIGNED);
        await user.click(button("Assign Agent"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Assign Ticket" }),
        );
        const submit = dialog.getByRole("button", { name: "Assign Ticket" });
        expect(submit).toHaveAttribute("aria-disabled", "true");
        expect(submit).toHaveAccessibleDescription("Choose an agent first");

        await user.click(dialog.getByRole("combobox", { name: "Assign to" }));
        await user.click(
            await screen.findByRole("option", { name: /Halima Bello/ }),
        );
        await user.type(
            dialog.getByRole("textbox", { name: "Assignment note" }),
            "Please look today",
        );
        await user.click(dialog.getByRole("button", { name: "Assign Ticket" }));

        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(value("Assigned agent")).toHaveTextContent("Halima Bello");
        expect(newestEntry()).toHaveTextContent("Assigned to Halima Bello");
        expect(newestEntry()).toHaveTextContent("Please look today");
        expect(button("Start Progress")).toBeVisible();
    });

    it("opens Reassign with the current agent and asks for another", async () => {
        const user = renderScreen(IN_PROGRESS);
        await user.click(button("Reassign Agent"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Reassign Ticket" }),
        );

        expect(
            dialog.getByRole("combobox", { name: "Assign to" }),
        ).toHaveTextContent("Chidinma Eze");
        expect(
            dialog.getByRole("button", { name: "Assign Ticket" }),
        ).toHaveAccessibleDescription("Choose a different agent first");
    });

    it("resolves only with a long enough note, then shows it", async () => {
        const user = renderScreen(IN_PROGRESS);
        await user.click(button("Resolve Ticket"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Resolve Ticket" }),
        );
        const submit = () =>
            dialog.getByRole("button", { name: "Resolve Ticket" });
        const note = dialog.getByRole("textbox", { name: "Resolution note" });
        expect(submit()).toHaveAttribute("aria-disabled", "true");

        await user.type(note, "Fixed");
        await user.click(submit());
        expect(
            await dialog.findByText("Enter at least 10 characters"),
        ).toBeVisible();

        await user.type(note, " in release 4.2");
        await user.click(submit());
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(value("Resolution note")).toHaveTextContent(
            "Fixed in release 4.2",
        );
        expect(value("SLA status")).toHaveTextContent("Missed");
        expect(
            screen.queryByRole("button", { name: "Resolve Ticket" }),
        ).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    });

    it("offers no action on a resolved ticket", () => {
        renderScreen(RESOLVED);
        for (const name of ["Reassign Agent", "Resolve Ticket"]) {
            expect(
                screen.queryByRole("button", { name }),
            ).not.toBeInTheDocument();
        }
    });

    it("hides every action without write access", () => {
        renderScreen(IN_PROGRESS, {
            ...SUPER_ADMIN,
            permissions: ["SUPPORT_ESCALATION.read"],
        });
        expect(value("Escalated by")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /Agent|Ticket|Progress/ }),
        ).not.toBeInTheDocument();
    });

    it("shows the not found page for an unknown ticket", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderScreen("nope")).toThrow("NOT_FOUND");
    });
});
