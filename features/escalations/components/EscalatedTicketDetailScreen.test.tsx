import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    choose,
    notFoundPage,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { mockEscalatedId } from "@/mocks/fixtures/support";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { EscalatedTicketDetailScreen } from "./EscalatedTicketDetailScreen";

// covers: spec 0027, Figma 4604:121583 (open), 4604:121668 (in progress),
// 4604:121755 (resolved) and the assign, reassign and resolve dialogs

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const OWNER = "platform@careconnect.test";
const IN_PROGRESS = 1044;
const UNASSIGNED = 1041;
const RESOLVED = 1039;
const API = "*/api/v1/admin/sys/support/tickets/:id";

async function renderScreen(n: number, email = OWNER) {
    const user = await renderPatients(
        <EscalatedTicketDetailScreen ticketId={mockEscalatedId(n)} />,
        { email },
    );
    await screen.findByRole("heading", { level: 1, name: `TCK-${n}` });
    return user;
}
/** The mock API's ticket TCK-`n` now. */
const ticketNow = (n: number) =>
    getMockStore().support.escalated.find(
        ({ ticket }) => ticket.id === mockEscalatedId(n),
    )!;
/** Gives the Access Admin role only this much of Support & Escalation. */
function escalationOnly(write: boolean) {
    const role = getMockStore().roles.PLATFORM.find(
        ({ name }) => name === "Access Admin",
    )!;
    role.permissions = role.permissions.map(p => ({
        ...p,
        read: p.module === "SUPPORT_ESCALATION",
        write: write && p.module === "SUPPORT_ESCALATION",
        configure: false,
    }));
    return "access@careconnect.test";
}
/** Every save the screen sends, as "start", "assign" or "resolve". */
function recordSaves() {
    const saves: string[] = [];
    server.events.on("request:start", ({ request }) => {
        const action = request.url.split("/").at(-1);
        if (request.method === "POST" && request.url.includes("/support/"))
            saves.push(action!);
    });
    return saves;
}

const button = (name: string) => screen.getByRole("button", { name });
const value = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const newestEntry = () =>
    within(screen.getByRole("region", { name: "Audit Log" })).getAllByRole(
        "listitem",
    )[0];

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("EscalatedTicketDetailScreen", () => {
    it("shows the ticket's details and audit log", async () => {
        await renderScreen(IN_PROGRESS);

        expect(
            screen.getByRole("heading", { level: 1, name: "TCK-1044" }),
        ).toBeVisible();
        expect(value("Originating tenant")).toHaveTextContent(
            "Lagos HomeCare Specialists (Ten-1001)",
        );
        expect(value("Escalated by")).toHaveTextContent("L2 Support Desk");
        expect(value("SLA status")).toHaveTextContent("Breached by 2h 15m");
        expect(value("Assigned agent")).toHaveTextContent("Chidinma Eze");
        expect(newestEntry()).toHaveTextContent("SLA threshold breached");
        expect(button("Reassign Agent")).toBeVisible();
        expect(button("Resolve Ticket")).toBeVisible();
    });

    // jsdom has no layout, so this guards the class that lets the buttons wrap
    // on a phone. It does not measure the width.
    it("lets the action buttons wrap inside the page", async () => {
        await renderScreen(UNASSIGNED);

        expect(button("Start Progress").closest("header")).toHaveClass(
            "[&>div>div:last-child]:shrink",
        );
        expect(button("Start Progress").parentElement).toHaveClass("flex-wrap");
    });

    it("starts an unassigned ticket, assigns it to you and moves focus", async () => {
        const user = await renderScreen(UNASSIGNED);
        expect(value("Assigned agent")).toHaveTextContent("Unassigned");

        await user.click(button("Start Progress"));

        expect(
            await screen.findByRole("button", { name: "Resolve Ticket" }),
        ).toBeVisible();
        expect(value("Assigned agent")).toHaveTextContent(
            stubAdminUser(OWNER).fullName,
        );
        expect(newestEntry()).toHaveTextContent("Progress started");
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });

    it("assigns an agent with a note, leaving the status alone", async () => {
        const user = await renderScreen(UNASSIGNED);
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
        const user = await renderScreen(IN_PROGRESS);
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
        const user = await renderScreen(IN_PROGRESS);
        await user.click(button("Resolve Ticket"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Resolve Ticket" }),
        );
        const submit = () =>
            dialog.getByRole("button", { name: "Resolve Ticket" });
        const note = dialog.getByRole("textbox", { name: "Resolution note" });
        expect(submit()).toHaveAttribute("aria-disabled", "true");
        // AC-10: it says what else this closes, and who reads the note.
        expect(note).toHaveAccessibleDescription(
            "This also resolves the organisation's ticket, and the note goes to the person who raised it.",
        );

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
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });

    it("offers no action on a resolved ticket", async () => {
        await renderScreen(RESOLVED);
        for (const name of ["Reassign Agent", "Resolve Ticket"]) {
            expect(
                screen.queryByRole("button", { name }),
            ).not.toBeInTheDocument();
        }
    });

    it("hides every action without write access", async () => {
        await renderScreen(IN_PROGRESS, escalationOnly(false));
        expect(value("Escalated by")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /Agent|Ticket|Progress/ }),
        ).not.toBeInTheDocument();
    });

    it("shows the not found page for an unknown ticket", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderPatients(<EscalatedTicketDetailScreen ticketId="nope" />, {
            email: OWNER,
        });
        expect(await notFoundPage()).toBeVisible();
    });

    it("lets an admin who cannot list the others take the ticket", async () => {
        const user = await renderScreen(UNASSIGNED, escalationOnly(true));
        await user.click(button("Assign Agent"));
        expect(await screen.findByText(/only you are listed/)).toBeVisible();
        await user.click(screen.getByRole("combobox", { name: "Assign to" }));
        expect(await screen.findAllByRole("option")).toHaveLength(1);
    });
});

describe("saving an escalated ticket safely", () => {
    it("sends nothing when a colleague resolved it first", async () => {
        const user = await renderScreen(IN_PROGRESS);
        const saves = recordSaves();
        await user.click(button("Resolve Ticket"));
        await user.type(
            await screen.findByRole("textbox", { name: "Resolution note" }),
            "Fixed in release 4.2",
        );
        const now = ticketNow(IN_PROGRESS);
        now.ticket.status = "RESOLVED";
        now.resolution = "A colleague fixed it";
        await user.click(
            within(screen.getByRole("dialog")).getByRole("button", {
                name: "Resolve Ticket",
            }),
        );

        await waitFor(() =>
            expect(value("Resolution note")).toHaveTextContent(
                "A colleague fixed it",
            ),
        );
        expect(saves).toEqual([]);
        expect(notify.warning).toHaveBeenCalledOnce();
        expect(notify.success).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });

    it("asks before replacing a colleague's assignment", async () => {
        const user = await renderScreen(UNASSIGNED);
        const saves = recordSaves();
        await user.click(button("Assign Agent"));
        await choose(user, "Assign to", "Halima Bello");
        Object.assign(ticketNow(UNASSIGNED).ticket, {
            engineerId: "someone",
            engineerName: "Kemi Balogun",
        });
        await user.click(button("Assign Ticket"));

        const clash = within(await screen.findByRole("alertdialog"));
        expect(saves).toEqual([]);
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(value("Assigned agent")).toHaveTextContent("Kemi Balogun"),
        );
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(saves).toEqual([]);
    });

    it("never sends twice after a lost answer, and keeps the note", async () => {
        const user = await renderScreen(IN_PROGRESS);
        const saves = recordSaves();
        server.use(http.post(`${API}/resolve`, () => HttpResponse.error()));
        await user.click(button("Resolve Ticket"));
        const note = await screen.findByRole("textbox", {
            name: "Resolution note",
        });
        await user.type(note, "Fixed in release 4.2");
        await user.click(
            within(screen.getByRole("dialog")).getByRole("button", {
                name: "Resolve Ticket",
            }),
        );

        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(saves).toEqual(["resolve"]);
        expect(note).toHaveValue("Fixed in release 4.2");
    });
});

describe("the limits on an escalated ticket's notes", () => {
    it("cuts an assignment note at 500 characters (AC-6)", async () => {
        const user = await renderScreen(UNASSIGNED);
        await user.click(button("Assign Agent"));
        const note = await screen.findByRole("textbox", {
            name: "Assignment note",
        });
        await user.click(note);
        await user.paste("a".repeat(501));
        expect(note).toHaveValue("a".repeat(500));
    });

    it("cuts a resolution note at 1,000 characters (AC-10)", async () => {
        const user = await renderScreen(IN_PROGRESS);
        await user.click(button("Resolve Ticket"));
        const note = await screen.findByRole("textbox", {
            name: "Resolution note",
        });
        await user.click(note);
        await user.paste("a".repeat(1001));
        expect(note).toHaveValue("a".repeat(1000));
    });

    it("leaves a ticket with its engineer when you start it (AC-6)", async () => {
        const user = await renderScreen(1043);
        await user.click(button("Start Progress"));
        await screen.findByRole("button", { name: "Resolve Ticket" });
        expect(value("Assigned agent")).toHaveTextContent("Chidinma Eze");
        expect(notify.success).toHaveBeenCalledOnce();
    });
});
