import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    REASON_TEXT,
    comeBack,
    failWith,
    finance,
    isBlocked,
    lastCsv,
    loseAnswer,
    pickToday,
    recordBodies,
    recordSaves,
} from "@/features/finance/components/finance.test-utils";
import { todayInLagos } from "@/features/finance/lib/days";
import type { MandateInput } from "@/features/finance/types";
import {
    READ_ONLY,
    button,
    dialog,
    findButton,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { mockMandateId } from "@/mocks/fixtures/finance";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";

import { DirectDebitDetailScreen } from "./DirectDebitDetailScreen";
import { DirectDebitScreen } from "./DirectDebitScreen";

// covers: spec 0010 AC-3 to AC-6, AC-13, AC-16 to AC-21

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/csv", async original => ({
    ...(await original<typeof import("@/lib/csv")>()),
    downloadCsv: vi.fn(),
    downloadBlob: vi.fn(),
}));

const mandateNow = (n: number) =>
    finance().mandates.find(({ mandate }) => mandate.id === mockMandateId(n))!;
async function open(n: number, email?: string) {
    const user = await renderPatients(
        <DirectDebitDetailScreen id={mockMandateId(n)} />,
        { email },
    );
    await screen.findAllByText("Insufficient funds");
    return user;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("direct debit collections", () => {
    it("records a failed one only with a reason (AC-19)", async () => {
        const user = await open(146);
        await user.click(await findButton("Record Result"));
        const box = await dialog("Record collection result");
        const saves = recordSaves();
        await user.click(box.getByRole("radio", { name: "Failed" }));
        await user.click(box.getByRole("button", { name: "Record Result" }));
        expect(saves).toEqual([]);
        await user.type(box.getByLabelText(/Reason/), REASON_TEXT);
        await user.click(box.getByRole("button", { name: "Record Result" }));
        await waitFor(() =>
            expect(mandateNow(146).collections[0]).toMatchObject({
                status: "FAILED",
                failureReason: REASON_TEXT,
            }),
        );
    });

    it("turns an older failed one into an invoice while a newer one is pending (AC-18, AC-19)", async () => {
        const user = await open(146);
        expect(mandateNow(146).collections[0].status).toBe("PENDING");
        await user.click(await findButton("Convert to Invoice"));
        const box = await dialog("Convert to invoice");
        await user.click(box.getByRole("button", { name: "Send Invoice" }));
        await waitFor(() =>
            expect(mandateNow(146).collections[1].invoiceId).toBeTruthy(),
        );
        const id = mandateNow(146).collections[1].invoiceId!;
        await waitFor(() =>
            expect(
                screen
                    .getAllByRole("link")
                    .some(
                        link =>
                            link.getAttribute("href") ===
                            `/finance/invoices/${id}`,
                    ),
            ).toBe(true),
        );
    });

    it("offers no retry on a cancelled mandate, but still an invoice", async () => {
        await open(143);
        expect(await findButton("Convert to Invoice")).toBeVisible();
        expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    });

    it("shows a reader no control (AC-4)", async () => {
        await open(146, READ_ONLY);
        expect(
            screen.queryByRole("button", {
                name: /Record|Retry|Convert|Cancel/,
            }),
        ).toBeNull();
    });
});

describe("running a collection (AC-20)", () => {
    it("asks again when the batch changed since it was shown", async () => {
        const user = await renderPatients(<DirectDebitScreen />);
        await user.click(await findButton("Run Collection"));
        const box = within(await screen.findByRole("alertdialog"));
        await box.findByText("Included in Run");
        mandateNow(145).mandate.amount = 75000;
        const saves = recordSaves();
        const confirm = box.getByRole("button", {
            name: "Confirm & Execute Run",
        });
        await user.click(confirm);
        expect(await box.findByText("The list changed")).toBeVisible();
        expect(saves).toEqual([]);
        await user.click(confirm);
        await waitFor(() => expect(saves).toEqual(["POST /mandates/run"]));
    });
});

describe("a result for an attempt that was retried meanwhile (AC-5, AC-19)", () => {
    /** A window filled in for the first attempt, which a colleague retries. */
    async function start() {
        const user = await open(146);
        await user.click(await findButton("Record Result"));
        const box = await dialog("Record collection result");
        await user.click(box.getByRole("radio", { name: "Successful" }));
        mandateNow(146).collections[0].attempts = 2;
        return { user, box, saves: recordSaves() };
    }

    it("is not sent, and the page shows the newest attempt", async () => {
        const { user, box, saves } = await start();
        await user.click(box.getByRole("button", { name: "Record Result" }));
        await waitFor(() => expect(notify.warning).toHaveBeenCalled());
        expect(saves).toEqual([]);
        expect(mandateNow(146).collections[0].status).toBe("PENDING");
    });

    it("cannot be sent after a refresh either, as the window closes", async () => {
        const { saves } = await start();
        comeBack();
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(saves).toEqual([]);
    });
});

describe("retrying a failed collection (AC-19)", () => {
    it("asks first, then puts it back to pending", async () => {
        const user = await open(146);
        await user.click(await findButton("Retry"));
        const box = await dialog("Retry this collection?");
        await user.click(box.getByRole("button", { name: "Retry Collection" }));
        await waitFor(() =>
            expect(mandateNow(146).collections[1]).toMatchObject({
                status: "PENDING",
                attempts: 2,
            }),
        );
    });

    it("sends nothing once a colleague already retried it (AC-5)", async () => {
        const user = await open(146);
        await user.click(await findButton("Retry"));
        const box = await dialog("Retry this collection?");
        mandateNow(146).collections[1].attempts = 2;
        const saves = recordSaves();
        await user.click(box.getByRole("button", { name: "Retry Collection" }));
        await waitFor(() => expect(notify.warning).toHaveBeenCalled());
        expect(saves).toEqual([]);
    });
});

describe("registering a mandate (AC-17)", () => {
    const NUMBER = "0123456789";
    let client: QueryClient;
    /** Hands the app's own cache to the test. */
    function Cache() {
        const queryClient = useQueryClient();
        return (
            <output
                ref={() => {
                    client = queryClient;
                }}
            />
        );
    }
    /** Fills in everything, for a patient of the mock API. */
    async function fillIn(name: RegExp, accountNumber: string) {
        const user = await renderPatients(
            <>
                <DirectDebitScreen />
                <Cache />
            </>,
        );
        await user.click(await findButton("Register Mandate"));
        const box = await dialog("Register Mandate");
        await box.findByText("Select patient");
        await user.click(box.getByLabelText("Patient*"));
        await user.click(await screen.findByRole("option", { name }));
        await user.type(box.getByLabelText(/^Amount/), "45,000");
        await user.click(box.getByRole("radio", { name: "Weekly" }));
        await user.type(box.getByLabelText(/Bank Name/), "GTBank");
        await user.type(box.getByLabelText(/Account Name/), "Uche Okonkwo");
        await user.type(box.getByLabelText(/Account Number/), accountNumber);
        await pickToday(user, /First Debit Date/);
        const submit = () =>
            user.click(box.getByRole("button", { name: "Register Mandate" }));
        return { user, box, submit };
    }

    it("sends what was typed, and starts as Pending", async () => {
        const { submit } = await fillIn(/^Uche Okonkwo/, NUMBER);
        const bodies = recordBodies<MandateInput>("/mandates");
        await submit();
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(bodies).toEqual([
            {
                patientId: mockPatientId(119),
                amount: 45000,
                frequency: "WEEKLY",
                bankName: "GTBank",
                accountName: "Uche Okonkwo",
                accountNumber: NUMBER,
                firstDebitOn: todayInLagos(),
            },
        ]);
        expect(finance().mandates[0].mandate.status).toBe("PENDING");
    });

    it.each(["012345678", "01234abcde"])(
        "refuses %s as an account number",
        async text => {
            const { box, submit } = await fillIn(/^Uche Okonkwo/, text);
            const saves = recordSaves();
            await submit();
            expect(await box.findByText("Enter all 10 digits")).toBeVisible();
            expect(box.getByLabelText(/Account Number/)).toBeInvalid();
            expect(saves).toEqual([]);
        },
    );

    it("keeps the full number nowhere once it is saved", async () => {
        const { user, submit } = await fillIn(/^Uche Okonkwo/, NUMBER);
        await submit();
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        const kept = () =>
            JSON.stringify([
                client
                    .getMutationCache()
                    .getAll()
                    .map(({ state }) => state),
                client
                    .getQueryCache()
                    .getAll()
                    .map(({ queryKey, state }) => [queryKey, state.data]),
            ]);
        await waitFor(() => expect(kept()).not.toContain(NUMBER));
        expect(document.body).not.toHaveTextContent(NUMBER);
        await user.click(button("Register Mandate"));
        const again = await dialog("Register Mandate");
        expect(again.getByLabelText(/Account Number/)).toHaveValue("");
    });

    it("forgets the number when the window is closed, and turns autofill off", async () => {
        const { user, box } = await fillIn(/^Uche Okonkwo/, NUMBER);
        expect(box.getByLabelText(/Account Number/)).toHaveAttribute(
            "autocomplete",
            "off",
        );
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        await waitFor(() => expect(button("Register Mandate")).toHaveFocus());
        await user.click(button("Register Mandate"));
        const again = await dialog("Register Mandate");
        expect(again.getByLabelText(/Account Number/)).toHaveValue("");
    });

    it("says beside the patient that they already have one", async () => {
        const { box, submit } = await fillIn(/^Amina Okafor/, NUMBER);
        await submit();
        expect(
            await box.findByText(/This patient already has a mandate/),
        ).toBeVisible();
        expect(box.getByLabelText(/Account Number/)).toHaveValue(NUMBER);
    });

    it("says it may have been saved after a lost answer, and sends once (AC-6)", async () => {
        const { box, submit } = await fillIn(/^Uche Okonkwo/, NUMBER);
        loseAnswer("post", "/mandates");
        const saves = recordSaves();
        await submit();
        expect(
            await box.findByText("This mandate may have been saved"),
        ).toBeVisible();
        expect(saves).toEqual(["POST /mandates"]);
    });
});

describe("activating and cancelling a mandate", () => {
    const show = (n: number) =>
        renderPatients(<DirectDebitDetailScreen id={mockMandateId(n)} />);

    it("activates only after the admin confirms the bank approved it (AC-17)", async () => {
        const user = await show(144);
        const saves = recordSaves();
        await user.click(await findButton("Activate Mandate"));
        const box = await dialog("Did the bank approve this mandate?");
        expect(saves).toEqual([]);
        await user.click(box.getByRole("button", { name: "Yes, Activate" }));
        await waitFor(() =>
            expect(mandateNow(144).mandate.status).toBe("ACTIVE"),
        );
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Activate Mandate" }),
            ).toBeNull(),
        );
    });

    it("keeps the window open when activating fails", async () => {
        const user = await show(144);
        await user.click(await findButton("Activate Mandate"));
        const box = await dialog("Did the bank approve this mandate?");
        failWith("post", "/mandates/:id/activate", 403);
        await user.click(box.getByRole("button", { name: "Yes, Activate" }));
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(
            box.getByRole("button", { name: "Yes, Activate" }),
        ).toBeVisible();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("cancels only with a reason, and then shows it (AC-21)", async () => {
        const user = await show(145);
        await user.click(await findButton("Cancel Mandate"));
        const shell = await screen.findByRole("dialog");
        const box = within(shell);
        expect(shell).toHaveTextContent("No further debits run on");
        const saves = recordSaves();
        const confirm = box.getByRole("button", {
            name: "Confirm Cancellation",
        });
        await user.click(confirm);
        expect(await box.findByText("Enter a reason")).toBeVisible();
        expect(saves).toEqual([]);
        await user.type(box.getByLabelText(/Cancellation Reason/), REASON_TEXT);
        await user.click(confirm);
        await waitFor(() =>
            expect(mandateNow(145).mandate).toMatchObject({
                status: "CANCELLED",
                cancelReason: REASON_TEXT,
            }),
        );
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Cancel Mandate" }),
            ).toBeNull(),
        );
    });
});

describe("the mandate list", () => {
    it("exports the rows on screen, with the account number left out (AC-13)", async () => {
        const user = await renderPatients(<DirectDebitScreen />);
        await screen.findByText("DDM-00146");
        await user.click(screen.getByRole("tab", { name: "Cancelled" }));
        await waitFor(() => expect(screen.queryByText("DDM-00146")).toBeNull());
        await user.click(await findButton("Export this page"));
        const { filename, lines } = lastCsv();
        expect(filename).toBe("direct-debit-mandates.csv");
        expect(lines).toHaveLength(2);
        expect(lines[1]).toContain("DDM-00143");
        expect(lines.join()).not.toContain("8172");
    });

    it("says how many collections a run opened, and their total (AC-20)", async () => {
        const user = await renderPatients(<DirectDebitScreen />);
        await user.click(await findButton("Run Collection"));
        const box = within(await screen.findByRole("alertdialog"));
        await box.findByText("Included in Run");
        await user.click(
            box.getByRole("button", { name: "Confirm & Execute Run" }),
        );
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "2 collections opened",
                expect.stringContaining("₦105,000.00"),
            ),
        );
    });

    it("blocks a second run after a lost answer until the tick (AC-16)", async () => {
        loseAnswer("post", "/mandates/run");
        const user = await renderPatients(<DirectDebitScreen />);
        await user.click(await findButton("Run Collection"));
        const box = within(await screen.findByRole("alertdialog"));
        await box.findByText("Included in Run");
        const saves = recordSaves();
        await user.click(
            box.getByRole("button", { name: "Confirm & Execute Run" }),
        );
        const tick = await screen.findByRole("checkbox", {
            name: "I checked the list and want to run it again",
        });
        expect(saves).toEqual(["POST /mandates/run"]);
        isBlocked(button("Run Collection"));
        await user.click(tick);
        expect(button("Run Collection")).not.toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });
});
