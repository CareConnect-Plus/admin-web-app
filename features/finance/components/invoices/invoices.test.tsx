import * as React from "react";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    failWith,
    finance,
    isBlocked,
    pickToday,
    recordBodies,
    recordReads,
    recordSaves,
} from "@/features/finance/components/finance.test-utils";
import type { InvoiceInput } from "@/features/finance/types";
import {
    READ_ONLY,
    button,
    choose,
    dialog,
    findButton,
    patientNow,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { mockDay } from "@/mocks/fixtures/clinical";
import { mockInvoiceId } from "@/mocks/fixtures/finance";
import { server } from "@/mocks/node";

import { CreateInvoiceScreen } from "./CreateInvoiceScreen";
import { EditInvoiceScreen } from "./EditInvoiceScreen";
import { InvoiceDetailScreen } from "./InvoiceDetailScreen";
import { InvoicesScreen } from "./InvoicesScreen";

// covers: spec 0010 AC-2, AC-4 to AC-6, AC-21 to AC-23, AC-26

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const DRAFT = mockInvoiceId(108);
const draftNow = () =>
    finance().invoices.find(({ invoice }) => invoice.id === DRAFT)!;
async function edit() {
    const user = await renderPatients(<EditInvoiceScreen id={DRAFT} />);
    await findButton("Save Draft");
    await waitFor(() =>
        expect(screen.queryByText("Loading patients…")).toBeNull(),
    );
    return user;
}
/** A second registered member beside Sarah. */
const addMember = () => {
    const { family } = patientNow(119);
    family.push({
        ...family[0],
        id: "11111111-1111-4111-8111-111111111111",
        fullName: "Ben Okonkwo",
        email: "ben@example.com",
    });
};
function Visit() {
    const [here, setHere] = React.useState(true);
    return (
        <>
            <button onClick={() => setHere(now => !now)}>
                Leave or return
            </button>
            {here && <CreateInvoiceScreen />}
        </>
    );
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("creating an invoice", () => {
    it("blocks a second one after a 500 until the tick, also after reopening (AC-6, AC-22)", async () => {
        failWith("post", "/invoices", 500);
        const user = await renderPatients(<Visit />);
        await screen.findByText("Select patient");
        await user.click(screen.getByLabelText("Patient*"));
        await user.click((await screen.findAllByRole("option"))[0]);
        await pickToday(user, /Billing Period Starts/);
        await pickToday(user, /Billing Period Ends/);
        await pickToday(user, /Payment Due Date/);
        await user.click(screen.getByRole("radio", { name: /^Patient/ }));
        await user.type(screen.getByLabelText(/Service Type/), "Night care");
        await user.type(screen.getByLabelText(/Quantity/), "3");
        await user.type(screen.getByLabelText(/Unit Rate/), "19.99");
        await user.click(button("Generate Invoice"));
        const sheet = await dialog("INVOICE");
        expect(sheet.getAllByText("₦59.97")[0]).toBeVisible();
        const bodies = recordBodies<InvoiceInput>("/invoices");
        await user.click(sheet.getByRole("button", { name: "Send Invoice" }));
        await screen.findByText("The last invoice may have been saved");
        expect(bodies).toHaveLength(1);
        expect(bodies[0]).toMatchObject({
            send: true,
            recipient: "PATIENT",
            services: [{ type: "Night care", quantity: 3, unitRate: 19.99 }],
        });
        expect(screen.getByLabelText(/Service Type/)).toHaveValue("Night care");
        isBlocked(await findButton("Generate Invoice"));
        await user.click(button("Leave or return"));
        await user.click(button("Leave or return"));
        isBlocked(await findButton("Generate Invoice"));
        await user.click(
            screen.getByRole("checkbox", {
                name: "I checked the list and want to send this one",
            }),
        );
        expect(button("Generate Invoice")).not.toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });
});

describe("the family recipient (AC-22)", () => {
    it("cannot be chosen without a registered member", async () => {
        patientNow(119).family = [];
        const user = await edit();
        expect(
            await screen.findByText(
                "This patient has no registered family member",
            ),
        ).toBeVisible();
        const saves = recordSaves();
        await user.click(button("Save Draft"));
        expect(saves).toEqual([]);
    });

    it("is the only member, without asking which", async () => {
        const user = await edit();
        await waitFor(() =>
            expect(screen.queryByLabelText(/^Family Member/)).toBeNull(),
        );
        const bodies = recordBodies<InvoiceInput>("/invoices/");
        await user.click(button("Save Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({
            familyMemberId: patientNow(119).family[0].id,
            send: false,
        });
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith(`/finance/invoices/${DRAFT}`),
        );
    });

    it("is asked for when the draft was for someone else, even with one member", async () => {
        draftNow().recipientName = "Someone who left";
        const user = await edit();
        await screen.findByText("Select family member");
        const bodies = recordBodies<InvoiceInput>("/invoices/");
        await user.click(button("Save Draft"));
        expect(await screen.findByText("Choose a family member")).toBeVisible();
        expect(bodies).toEqual([]);
        const [sarah] = patientNow(119).family;
        await choose(
            user,
            "Family Member*",
            `${sarah.fullName} · ${sarah.email}`,
        );
        // The choice stays on screen.
        expect(screen.getByLabelText("Family Member*")).toHaveTextContent(
            sarah.fullName!,
        );
        await user.click(button("Save Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].familyMemberId).toBe(sarah.id);
    });

    it("is the only member when a draft for the patient moves to the family", async () => {
        draftNow().recipient = "PATIENT";
        draftNow().recipientName = "Uche Okonkwo";
        const user = await edit();
        await user.click(
            screen.getByRole("radio", { name: /^Registered family member/ }),
        );
        const bodies = recordBodies<InvoiceInput>("/invoices/");
        await user.click(button("Save Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].familyMemberId).toBe(patientNow(119).family[0].id);
    });

    it("is asked for when there are two", async () => {
        addMember();
        draftNow().recipientName = "Someone who left";
        const user = await edit();
        await screen.findByText("Select family member");
        const bodies = recordBodies<InvoiceInput>("/invoices/");
        await user.click(button("Save Draft"));
        expect(await screen.findByText("Choose a family member")).toBeVisible();
        expect(bodies).toEqual([]);
        await choose(user, "Family Member*", "Ben Okonkwo · ben@example.com");
        await user.click(button("Save Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].familyMemberId).toBe(
            "11111111-1111-4111-8111-111111111111",
        );
    });
});

describe("a draft", () => {
    it("offers only Reload once a colleague sent it (AC-23, AC-26)", async () => {
        const user = await edit();
        draftNow().invoice.status = "SENT";
        const saves = recordSaves();
        await user.click(button("Save Draft"));
        const box = await screen.findByRole("alertdialog");
        expect(box).toHaveTextContent("Someone else changed this record");
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).toBeNull();
        await user.click(button("Reload"));
        expect(
            await screen.findByText("This invoice is no longer a draft"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("is deleted after asking, and the page leaves", async () => {
        const user = await renderPatients(<InvoiceDetailScreen id={DRAFT} />);
        await user.click(await findButton(/Delete/));
        const box = await dialog("Delete this draft?");
        await user.click(box.getByRole("button", { name: "Delete Draft" }));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/finance/invoices"),
        );
        expect(draftNow()).toBeUndefined();
    });
});

describe("sending a draft from its page (AC-23)", () => {
    async function review() {
        const user = await renderPatients(<InvoiceDetailScreen id={DRAFT} />);
        await user.click(await findButton("Review & Send"));
        return { user, sheet: await dialog("INVOICE") };
    }

    it("sends it once, and then offers no change", async () => {
        const { user, sheet } = await review();
        expect(sheet.getByText("sarah.okonkwo@example.com")).toBeVisible();
        const saves = recordSaves();
        await user.click(sheet.getByRole("button", { name: "Send Invoice" }));
        await waitFor(() => expect(draftNow().invoice.status).toBe("SENT"));
        expect(saves).toEqual([`POST /invoices/${DRAFT}/send`]);
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: /Delete|Send/ }),
            ).toBeNull(),
        );
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
    });

    it("sends nothing when a colleague changed the amounts meanwhile (AC-5)", async () => {
        const { user, sheet } = await review();
        draftNow().items[0].unitPrice = 1;
        const saves = recordSaves();
        await user.click(sheet.getByRole("button", { name: "Send Invoice" }));
        await waitFor(() => expect(notify.warning).toHaveBeenCalled());
        expect(saves).toEqual([]);
    });

    it("goes back to the list when someone deleted it", async () => {
        const { user, sheet } = await review();
        finance().invoices = [];
        await user.click(sheet.getByRole("button", { name: "Send Invoice" }));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/finance/invoices"),
        );
        expect(notify.warning).toHaveBeenCalledWith(
            "This draft was deleted",
            expect.any(String),
        );
    });

    it("shows a reader no control (AC-4)", async () => {
        await renderPatients(<InvoiceDetailScreen id={DRAFT} />, {
            email: READ_ONLY,
        });
        await screen.findByRole("table", { name: "Invoice activity" });
        expect(
            screen.queryByRole("button", { name: /Delete|Send/ }),
        ).toBeNull();
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
    });
});

describe("editing a draft", () => {
    it("goes back to the list when someone deleted it (AC-23)", async () => {
        const user = await edit();
        finance().invoices = [];
        const saves = recordSaves();
        await user.click(button("Save Draft"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/finance/invoices"),
        );
        expect(saves).toEqual([]);
    });

    it("says beside the recipient that the patient has no family member (AC-22)", async () => {
        const user = await edit();
        failWith("put", "/invoices/:id", 409, "NO_FAMILY_MEMBER");
        await user.click(button("Save Draft"));
        expect(
            await screen.findByText(
                "This patient has no registered family member. Choose the patient.",
            ),
        ).toBeVisible();
        expect(push).not.toHaveBeenCalled();
    });

    it("suggests service names, and fills in no price (AC-22)", async () => {
        await renderPatients(<CreateInvoiceScreen />);
        const service = await screen.findByLabelText(/Service Type/);
        const list = document.getElementById(service.getAttribute("list")!);
        expect(list?.querySelectorAll("option").length).toBeGreaterThan(0);
        expect(screen.getByLabelText(/Unit Rate/)).toHaveValue("");
    });
});

describe("the invoice list (AC-2)", () => {
    it("asks the API for the tab and dates in the URL", async () => {
        const reads = recordReads();
        const [from, to] = [mockDay(-3), mockDay(0)];
        await renderPatients(<InvoicesScreen />, {
            search: `?invoices_tab=overdue&invoices_range=${from}_${to}`,
        });
        expect(await screen.findByText("INV-2026-00106")).toBeVisible();
        expect(screen.queryByText("INV-2026-00107")).toBeNull();
        const line = reads.find(read => read.startsWith("/invoices?"))!;
        expect(
            Object.fromEntries(new URLSearchParams(line.split("?")[1])),
        ).toMatchObject({ status: "OVERDUE", from, to });
    });
});
