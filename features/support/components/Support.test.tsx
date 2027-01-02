import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    READ_ONLY,
    button,
    choose,
    dialog,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { moduleApi } from "@/lib/test/moduleApi";
import { MOCK_AGENTS, mockTicketId } from "@/mocks/fixtures/support";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { TicketDetailScreen } from "./detail/TicketDetailScreen";
import { SupportTicketsScreen } from "./list/SupportTicketsScreen";

// covers: spec 0016 AC-2 to AC-10, AC-15 and AC-16, on the `/tenant/support` endpoints

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const { failWith, loseAnswer, recordReads, recordSaves } =
    moduleApi("/support");

async function openTicket(n: number, email?: string) {
    const user = await renderPatients(
        <TicketDetailScreen id={mockTicketId(n)} />,
        { email },
    );
    await screen.findByRole("heading", { level: 1, name: `TCK-${n}` });
    return user;
}
const ticketNow = (n: number) =>
    getMockStore().support.tickets.find(
        ({ ticket }) => ticket.id === mockTicketId(n),
    )!;
const value = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const newestEntry = () =>
    within(screen.getByRole("region", { name: "Audit Log" })).getAllByRole(
        "listitem",
    )[0];
const noDialog = () =>
    waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("SupportTicketsScreen", () => {
    it("shows the API's figures and links each ticket by its id", async () => {
        await renderPatients(<SupportTicketsScreen />);
        await settled();
        expect(value("Open & In progress (L2)")).toHaveTextContent("2");
        expect(
            screen.getByText("1 unassigned awaiting agent claim"),
        ).toBeVisible();
        expect(screen.getByText("1 breached • 1 at risk")).toBeVisible();
        expect(value("Escalated to platform (L3)")).toHaveTextContent("1");
        expect(value("Resolved")).toHaveTextContent("9");

        const row = screen.getByRole("row", { name: /TCK-1044/ });
        expect(row).toHaveTextContent("App access");
        expect(row).toHaveTextContent("Daniel ObiCarer");
        expect(row).toHaveTextContent("Unassigned");
        expect(within(row).getByText("Breached by 1h 20m")).toHaveClass(
            "text-danger",
        );
        expect(within(row).getByRole("link")).toHaveAttribute(
            "href",
            `/support/${mockTicketId(1044)}`,
        );
    });

    it("sends the tab, level and page to the API", async () => {
        const reads = recordReads();
        const user = await renderPatients(<SupportTicketsScreen />);
        await settled();
        expect(reads).toContain("/tickets?page=0&size=10");

        await user.click(button(/Next/));
        await waitFor(() =>
            expect(reads.at(-1)).toBe("/tickets?page=1&size=10"),
        );
        await user.click(screen.getByRole("tab", { name: "Resolved" }));
        await choose(user, "Escalation level", "L3: Platform");
        await waitFor(() =>
            expect(reads.at(-1)).toBe(
                "/tickets?status=RESOLVED&level=L3&page=0&size=10",
            ),
        );
        await settled();
        expect(screen.getByRole("link", { name: /TCK-1042/ })).toBeVisible();
    });

    it("sends the search and agent in the URL, and clears them all", async () => {
        const reads = recordReads();
        let url = "";
        const user = await renderPatients(<SupportTicketsScreen />, {
            search: "?tickets_page=2",
            onUrlUpdate: ({ queryString }) => (url = queryString),
        });
        await settled();
        const box = screen.getByRole("searchbox", { name: "Search tickets" });
        await user.type(box, "payout ");
        await waitFor(() =>
            expect(reads.at(-1)).toBe("/tickets?search=payout&page=0&size=10"),
        );
        await choose(user, "Assigned agent", "Halima Bello");
        expect(await screen.findByText(/No results match/)).toBeVisible();
        expect(new URLSearchParams(url).get("tickets_search")).toBe("payout");
        expect(new URLSearchParams(url).get("tickets_agent")).toBe(
            MOCK_AGENTS[3].id,
        );
        expect(new URLSearchParams(url).has("tickets_page")).toBe(false);

        await user.click(button("Clear filters"));
        await waitFor(() => expect(url).toBe(""));
        expect(box).toHaveValue("");
        expect(
            await screen.findByRole("link", { name: /TCK-1044/ }),
        ).toBeVisible();
    });

    it("opens a link with every filter, and names an agent who left", async () => {
        const reads = recordReads();
        const user = await renderPatients(<SupportTicketsScreen />, {
            search: "?tickets_tab=open&tickets_level=L2&tickets_agent=gone&tickets_search=pin",
        });
        await settled();
        expect(reads).toContain(
            "/tickets?status=OPEN&level=L2&search=pin&agentId=gone&page=0&size=10",
        );
        expect(screen.getByRole("searchbox")).toHaveValue("pin");
        const agent = screen.getByLabelText("Assigned agent");
        await waitFor(() => expect(agent).toHaveTextContent("Unknown agent"));
        await choose(user, "Assigned agent", "All agents");
        expect(
            await screen.findByRole("link", { name: /TCK-1044/ }),
        ).toBeVisible();
    });

    it("keeps the list working when the agents cannot be loaded", async () => {
        server.use(
            http.get("*/tenant/options/admins", () =>
                HttpResponse.json({ error: "OOPS" }, { status: 500 }),
            ),
        );
        await renderPatients(<SupportTicketsScreen />);
        expect(
            await screen.findByText("We could not load the agents."),
        ).toBeVisible();
        expect(
            await screen.findByRole("link", { name: /TCK-1044/ }),
        ).toBeVisible();
    });
});

describe("SupportTicketsScreen with no tickets", () => {
    it("says that there is no ticket yet (AC-2)", async () => {
        getMockStore().support.tickets = [];
        await renderPatients(<SupportTicketsScreen />);
        expect(await screen.findByText("No support ticket yet")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Clear filters" }),
        ).toBeNull();
    });
});

describe("TicketDetailScreen", () => {
    it("shows the details and, once resolved, the note and no action", async () => {
        await openTicket(1042);
        expect(value("Raised by")).toHaveTextContent("Gbemi Olatunde (Carer)");
        expect(value("Issue type")).toHaveTextContent("Bug report");
        expect(value("SLA status")).toHaveTextContent("Met");
        expect(value("Reason for escalation")).toHaveTextContent(
            "Confirmed bug",
        );
        expect(screen.getByText(/saves again from version/)).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /Agent|Ticket|L3|Message/ }),
        ).toBeNull();
    });

    it("hides every action from a reader", async () => {
        await openTicket(1044, READ_ONLY);
        expect(
            screen.queryByRole("button", { name: /Agent|L3|Start|Message/ }),
        ).toBeNull();
    });

    it("shows the not found page for an unknown ticket", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderPatients(<TicketDetailScreen id="TCK-9999" />);
        expect(await notFoundPage()).toBeVisible();
    });

    it("starts a ticket nobody has, and takes it", async () => {
        const user = await openTicket(1044);
        await user.click(button("Start Progress"));
        expect(
            await screen.findByRole("button", { name: "Resolve Ticket" }),
        ).toBeVisible();
        expect(value("Assigned agent")).toHaveTextContent("Stub Tenant Admin");
        expect(newestEntry()).toHaveTextContent("Progress started");
    });

    it("assigns an active admin of the organisation, with a note", async () => {
        const user = await openTicket(1044);
        await user.click(button("Assign Agent"));
        const form = await dialog("Assign Ticket");
        await user.click(await form.findByLabelText(/Assign to/));
        await user.click(
            await screen.findByRole("option", { name: "Kemi Balogun" }),
        );
        await user.type(form.getByLabelText("Assignment note"), "Look today");
        await user.click(form.getByRole("button", { name: "Assign Ticket" }));
        await noDialog();
        expect(value("Assigned agent")).toHaveTextContent("Kemi Balogun");
        expect(newestEntry()).toHaveTextContent("Look today");
        expect(button("Start Progress")).toBeVisible();
    });

    it("escalates to L3, which pauses the SLA and blocks a second time", async () => {
        const user = await openTicket(1043);
        await user.click(button("Escalate to L3"));
        const form = await dialog("Escalate to L3");
        await user.click(form.getByRole("radio", { name: "Confirmed bug" }));
        await user.type(
            form.getByLabelText(/Summary for platform team/),
            "Weekend visits never load",
        );
        await user.click(form.getByRole("button", { name: "Escalate Ticket" }));
        await noDialog();
        expect(value("SLA status")).toHaveTextContent("Paused (Awaiting L3)");
        expect(value("Escalation level")).toHaveTextContent("L3: Platform");
        expect(screen.getByText("Weekend visits never load")).toBeVisible();
        expect(button("Escalate to L3")).toHaveAccessibleDescription(
            "Already escalated to L3",
        );
    });

    it("sends a message, clears the box and reads the ticket again", async () => {
        const user = await openTicket(1044);
        const saves = recordSaves();
        const box = screen.getByRole("textbox", { name: /^Message/ });
        await user.type(box, "We are looking into it");
        await user.click(button("Send Message"));
        await waitFor(() => expect(box).toHaveValue(""));
        expect(saves).toEqual([`POST /tickets/${mockTicketId(1044)}/message`]);
        await waitFor(() =>
            expect(newestEntry()).toHaveTextContent(
                "Message sent to requester",
            ),
        );
    });

    it("keeps the message after a lost answer and never sends it again", async () => {
        const user = await openTicket(1044);
        const saves = recordSaves();
        loseAnswer("post", "/tickets/:id/message");
        const box = screen.getByRole("textbox", { name: /^Message/ });
        await user.type(box, "We are looking into it");
        await user.click(button("Send Message"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(saves).toHaveLength(1);
        expect(box).toHaveValue("We are looking into it");
    });

    it("sends nothing when a colleague escalated it first", async () => {
        const user = await openTicket(1043);
        const saves = recordSaves();
        await user.click(button("Escalate to L3"));
        const form = await dialog("Escalate to L3");
        await user.click(form.getByRole("radio", { name: "Confirmed bug" }));
        await user.type(
            form.getByLabelText(/Summary for platform team/),
            "Weekend visits never load",
        );
        Object.assign(ticketNow(1043).ticket, {
            status: "ESCALATED",
            level: "L3",
        });
        await user.click(form.getByRole("button", { name: "Escalate Ticket" }));
        await noDialog();
        expect(saves).toEqual([]);
        expect(notify.warning).toHaveBeenCalledOnce();
    });

    it("resolves with a note, then keeps focus on the page", async () => {
        const user = await openTicket(1043);
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        await user.type(
            form.getByLabelText(/Resolution note/),
            "Rota sync restarted",
        );
        await user.click(form.getByRole("button", { name: "Resolve Ticket" }));
        await noDialog();
        expect(screen.getByText("Rota sync restarted")).toBeVisible();
        expect(screen.queryByRole("textbox")).toBeNull();
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });

    it("shows what the server refused beside the note", async () => {
        const user = await openTicket(1043);
        failWith("post", "/tickets/:id/resolve", 400, "X", "Say more please");
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        await user.type(
            form.getByLabelText(/Resolution note/),
            "Rota sync restarted",
        );
        await user.click(form.getByRole("button", { name: "Resolve Ticket" }));
        expect(await form.findByText("Say more please")).toBeVisible();
    });

    it("warns before resolving a ticket the platform team has", async () => {
        const user = await openTicket(1041);
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        expect(form.getByText(/The platform team may still be/)).toBeVisible();
        const saves = recordSaves();
        await user.type(
            form.getByLabelText(/Resolution note/),
            "Record corrected by hand",
        );
        await user.click(form.getByRole("button", { name: "Resolve Ticket" }));
        await noDialog();
        expect(saves).toEqual([`POST /tickets/${mockTicketId(1041)}/resolve`]);
    });

    it("warns first when the ticket went to L3 while the form was open", async () => {
        const user = await openTicket(1043);
        const saves = recordSaves();
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        const note = form.getByLabelText(/Resolution note/);
        await user.type(note, "Rota sync restarted");
        expect(form.queryByText(/The platform team may still be/)).toBeNull();
        ticketNow(1043).ticket = {
            ...ticketNow(1043).ticket,
            status: "ESCALATED",
            level: "L3",
        };
        const send = form.getByRole("button", { name: "Resolve Ticket" });
        await user.click(send);
        expect(
            await form.findByText(/The platform team may still be/),
        ).toBeVisible();
        expect(saves).toEqual([]);
        expect(note).toHaveValue("Rota sync restarted");
        expect(notify.warning).not.toHaveBeenCalled();
        expect(notify.success).not.toHaveBeenCalled();

        await user.click(send);
        await noDialog();
        expect(saves).toHaveLength(1);
        expect(screen.getByText("Rota sync restarted")).toBeVisible();
    });

    it("asks before replacing a colleague's assignment (AC-16)", async () => {
        const user = await openTicket(1044);
        const saves = recordSaves();
        await user.click(button("Assign Agent"));
        const form = await dialog("Assign Ticket");
        await user.click(await form.findByLabelText(/Assign to/));
        await user.click(
            await screen.findByRole("option", { name: "Halima Bello" }),
        );
        Object.assign(ticketNow(1044).ticket, {
            agentId: MOCK_AGENTS[1].id,
            agentName: "Kemi Balogun",
        });
        await user.click(form.getByRole("button", { name: "Assign Ticket" }));
        const clash = within(await screen.findByRole("alertdialog"));
        expect(saves).toEqual([]);
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(value("Assigned agent")).toHaveTextContent("Kemi Balogun"),
        );
        await noDialog();
        expect(saves).toEqual([]);
    });

    it("needs a note of 10 characters to resolve, and says who reads it (AC-8)", async () => {
        const user = await openTicket(1043);
        const saves = recordSaves();
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        const note = form.getByLabelText(/Resolution note/);
        expect(note).toHaveAccessibleDescription(
            "This note goes to the person who raised the ticket.",
        );
        await user.type(note, "  Fixed.  ");
        await user.click(form.getByRole("button", { name: "Resolve Ticket" }));
        expect(
            await form.findByText("Enter at least 10 characters"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("sends nothing and keeps the note when the fresh read fails (AC-16)", async () => {
        const user = await openTicket(1043);
        const saves = recordSaves();
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        const note = form.getByLabelText(/Resolution note/);
        await user.type(note, "Rota sync restarted");
        failWith("get", "/tickets/:id", 500);
        await user.click(form.getByRole("button", { name: "Resolve Ticket" }));
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(saves).toEqual([]);
        expect(note).toHaveValue("Rota sync restarted");
    });
});

describe("the ticket forms check what you enter", () => {
    it("needs an agent before it assigns (AC-6)", async () => {
        const user = await openTicket(1044);
        const saves = recordSaves();
        await user.click(button("Assign Agent"));
        const form = await dialog("Assign Ticket");
        await user.click(
            await form.findByRole("button", { name: "Assign Ticket" }),
        );
        expect(await form.findByText("Choose a support agent")).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("cuts an assignment note at 500 characters (AC-6)", async () => {
        const user = await openTicket(1044);
        await user.click(button("Assign Agent"));
        const note = (await dialog("Assign Ticket")).getByLabelText(
            "Assignment note",
        );
        await user.click(note);
        await user.paste("a".repeat(501));
        expect(note).toHaveValue("a".repeat(500));
    });

    it("needs a reason and 10 characters of summary to escalate (AC-7)", async () => {
        const user = await openTicket(1043);
        const saves = recordSaves();
        await user.click(button("Escalate to L3"));
        const form = await dialog("Escalate to L3");
        const send = form.getByRole("button", { name: "Escalate Ticket" });
        await user.click(send);
        expect(
            await form.findByText("Choose a reason for escalation"),
        ).toBeVisible();
        expect(
            form.getByText("Enter a summary for the platform team"),
        ).toBeVisible();

        const summary = form.getByLabelText(/Summary for platform team/);
        await user.type(summary, "Broken");
        expect(
            await form.findByText("Enter at least 10 characters"),
        ).toBeVisible();
        await user.clear(summary);
        await user.click(summary);
        await user.paste("a".repeat(1001));
        expect(summary).toHaveValue("a".repeat(1000));
        expect(saves).toEqual([]);
    });

    it("needs a message, and cuts one at 2,000 characters (AC-9)", async () => {
        const user = await openTicket(1044);
        const saves = recordSaves();
        const box = screen.getByRole("textbox", { name: /^Message/ });
        await user.type(box, "   ");
        await user.click(button("Send Message"));
        expect(await screen.findByText("Enter a message")).toBeVisible();
        expect(box).toHaveAccessibleDescription(/Enter a message/);
        expect(saves).toEqual([]);

        await user.clear(box);
        await user.click(box);
        await user.paste("a".repeat(2001));
        expect(box).toHaveValue("a".repeat(2000));
    });

    it("starts fresh after Cancel", async () => {
        const user = await openTicket(1043);
        await user.click(button("Resolve Ticket"));
        const form = await dialog("Resolve Ticket");
        await user.type(form.getByLabelText(/Resolution note/), "Half a note");
        await user.click(form.getByRole("button", { name: "Cancel" }));
        await noDialog();
        await user.click(button("Resolve Ticket"));
        expect(
            (await dialog("Resolve Ticket")).getByLabelText(/Resolution note/),
        ).toHaveValue("");
    });
});

describe("what a ticket offers and shows", () => {
    it("offers Reassign and Resolve on an escalated ticket (AC-5)", async () => {
        await openTicket(1041);
        expect(button("Reassign Agent")).toBeEnabled();
        expect(button("Resolve Ticket")).toBeEnabled();
        expect(button("Escalate to L3")).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        expect(
            screen.queryByRole("button", { name: "Start Progress" }),
        ).toBeNull();
    });

    it("leaves a ticket with its agent when you start it (AC-6)", async () => {
        Object.assign(ticketNow(1044).ticket, {
            agentId: MOCK_AGENTS[1].id,
            agentName: "Kemi Balogun",
        });
        const user = await openTicket(1044);
        await user.click(button("Start Progress"));
        await screen.findByRole("button", { name: "Resolve Ticket" });
        expect(value("Assigned agent")).toHaveTextContent("Kemi Balogun");
    });

    it("says what the API left empty (AC-4)", async () => {
        const detail = ticketNow(1044);
        detail.description = null;
        detail.history = [];
        Object.assign(detail.ticket, {
            subject: null,
            issueType: null,
            raisedByName: null,
            raisedByRole: null,
            level: null,
            slaDueAt: null,
            slaStatus: null,
        });
        await openTicket(1044);
        for (const label of [
            "Raised by",
            "Issue type",
            "Escalation level",
            "SLA status",
            "SLA deadline",
        ])
            expect(value(label)).toHaveTextContent("Not recorded");
        expect(value("Assigned agent")).toHaveTextContent("Unassigned");
        expect(screen.getByText("Nothing recorded yet.")).toBeVisible();
    });

    it("shows access denied, not the ticket, on a 403 (AC-1)", async () => {
        failWith("get", "/tickets/:id", 403, "PERMISSION_DENIED");
        await renderPatients(<TicketDetailScreen id={mockTicketId(1044)} />);
        expect(await screen.findByText(/access/i)).toBeVisible();
        expect(screen.queryByText("TCK-1044")).toBeNull();
    });
});

describe("the ticket list when something fails", () => {
    it("keeps the tickets when only the figures fail", async () => {
        failWith("get", "/tickets/summary", 500);
        await renderPatients(<SupportTicketsScreen />);
        expect(
            await screen.findByText("Could not load the support figures"),
        ).toBeVisible();
        expect(
            await screen.findByRole("link", { name: /TCK-1044/ }),
        ).toBeVisible();
    });

    it("loads the tickets again on Retry", async () => {
        failWith("get", "/tickets", 500);
        const user = await renderPatients(<SupportTicketsScreen />);
        const retry = await screen.findByRole("button", {
            name: /retry|try again/i,
        });
        server.resetHandlers();
        await user.click(retry);
        expect(
            await screen.findByRole("link", { name: /TCK-1044/ }),
        ).toBeVisible();
    });
});
