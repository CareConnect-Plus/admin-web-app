import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    READ_ONLY,
    button,
    dialog,
    findButton,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import {
    ESTHER,
    GRACE,
    NNEKA,
    SARAH,
    SOLA,
    WRITER,
    personNow,
    staffCalls,
} from "@/features/staff/components/staff.test-utils";
import { mockStaffId } from "@/mocks/fixtures/staff";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { StaffDetailScreen } from "./StaffDetailScreen";

// covers: spec 0012 AC-3 to AC-6, AC-10 to AC-22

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

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

const open = (id: string, options?: Parameters<typeof renderPatients>[1]) =>
    renderPatients(<StaffDetailScreen staffId={id} />, options);
type User = Awaited<ReturnType<typeof open>>;
async function menu(user: User, item?: string) {
    await user.click(await findButton("More actions"));
    if (item)
        await user.click(await screen.findByRole("menuitem", { name: item }));
    else
        return (await screen.findAllByRole("menuitem")).map(
            ({ textContent }) => textContent,
        );
}
async function pickReason(
    user: User,
    box: Awaited<ReturnType<typeof dialog>>,
    reason: string,
) {
    await user.click(box.getByLabelText(/^Reason/));
    await user.click(await screen.findByRole("option", { name: reason }));
}

describe("the profile", () => {
    it("shows the details, the masked numbers and the activity log", async () => {
        await open(GRACE.id);
        expect(
            await screen.findByRole("heading", { level: 1, name: GRACE.name }),
        ).toBeVisible();
        expect(screen.getByText("*******7421")).toBeVisible();
        expect(screen.getByText("Not assigned")).toBeVisible();
        expect(await screen.findByText(/Staff added/i)).toBeVisible();
    });

    it("shows the not found page for an unknown id", async () => {
        await open(mockStaffId(999));
        expect(await notFoundPage()).toBeVisible();
    });

    it("gives a reader no write control", async () => {
        await open(NNEKA.id, { email: READ_ONLY });
        expect(await screen.findByText(/Deactivation scheduled/)).toBeVisible();
        for (const name of ["Edit", "More actions", "Cancel change"])
            expect(screen.queryByRole("button", { name })).toBeNull();
    });

    it.each([
        ["Active", ESTHER.id, ["Suspend", "Deactivate"]],
        ["Pending", mockStaffId(1), ["Suspend", "Deactivate"]],
        ["Invited", mockStaffId(2), ["Resend invitation", "Cancel invitation"]],
        ["Suspended", mockStaffId(4), ["Reinstate", "Deactivate"]],
        ["Suspended, with a scheduled change", mockStaffId(5), ["Reinstate"]],
    ])("offers what an %s person allows", async (_name, id, items) => {
        const user = await open(id);
        expect(await menu(user)).toEqual(items);
    });

    it("offers nothing for a deactivated person", async () => {
        await open(mockStaffId(6));
        expect(await screen.findByText("Deactivation details")).toBeVisible();
        expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });
});

describe("Edit", () => {
    it("locks email and role, and saves the rest", async () => {
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff");
        expect(box.getByLabelText(/Email Address/)).toBeDisabled();
        const name = box.getByLabelText(/Full Name/);
        await user.clear(name);
        await user.type(name, "Esther Bello");
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(personNow(ESTHER.id).detail.staff.fullName).toBe("Esther Bello");
    });

    it("asks first when someone else changed them", async () => {
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff");
        personNow(ESTHER.id).detail.staff.fullName = "Changed Elsewhere";
        await user.type(box.getByLabelText(/Full Name/), " Ann");
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        expect(await screen.findByRole("alertdialog")).toBeVisible();
        expect(saves).toEqual([]);
    });
});

describe("the invitation", () => {
    it("says when it expired, and resending sends a new one", async () => {
        const user = await open(mockStaffId(3));
        expect(
            await screen.findByText("This invitation has expired"),
        ).toBeVisible();
        await menu(user, "Resend invitation");
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(await screen.findByText("Invitation sent")).toBeVisible();
    });

    it("warns when no email went out", async () => {
        const user = await open(mockStaffId(2));
        await findButton("More actions");
        server.use(
            http.post("*/staff/:id/invitation/resend", () =>
                HttpResponse.json({
                    staff: null,
                    emailSent: false,
                    inviteExpiresAt: null,
                }),
            ),
        );
        await menu(user, "Resend invitation");
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "No invitation email went out",
                expect.stringContaining("Resend invitation"),
            ),
        );
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("cancels after asking, then leaves for the list", async () => {
        const user = await open(mockStaffId(2));
        await menu(user, "Cancel invitation");
        const box = await dialog("Cancel this invitation?");
        await user.click(
            box.getByRole("button", { name: "Yes, Cancel Invitation" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/staff"));
        expect(() => personNow(mockStaffId(2))).toThrow();
    });
});

describe("status actions", () => {
    it("suspends with a reason, and shows what the API answered", async () => {
        const user = await open(ESTHER.id);
        await menu(user, "Suspend");
        const box = await dialog("Suspend Staff");
        expect(
            box.getByRole("checkbox", { name: "Email the staff member" }),
        ).toBeChecked();
        await pickReason(user, box, "Extended leave");
        await user.click(box.getByRole("button", { name: "Suspend Staff" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(personNow(ESTHER.id).detail.staff.status).toBe("SUSPENDED");
        expect(await screen.findByText("Suspension details")).toBeVisible();
        expect(
            await screen.findByRole("link", {
                name: "See their upcoming visits",
            }),
        ).toHaveAttribute(
            "href",
            `/visits?visits_tab=upcoming&visits_carerId=${ESTHER.id}`,
        );
    });

    it("needs details for Other", async () => {
        const user = await open(ESTHER.id);
        await menu(user, "Suspend");
        const box = await dialog("Suspend Staff");
        await pickReason(user, box, "Other");
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", { name: "Suspend Staff" }));
        expect(await box.findByText("Say what the reason is")).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("keeps the form when they are on a visit", async () => {
        const user = await open(SARAH.id);
        await menu(user, "Suspend");
        const box = await dialog("Suspend Staff");
        await pickReason(user, box, "Extended leave");
        await user.type(box.getByLabelText(/Additional Details/), "From May");
        await user.click(box.getByRole("button", { name: "Suspend Staff" }));
        expect(await box.findByText(/on a visit right now/)).toBeVisible();
        expect(
            box.getByRole("link", { name: "See their visits" }),
        ).toHaveAttribute("href", `/visits?visits_carerId=${SARAH.id}`);
        expect(box.getByLabelText(/Additional Details/)).toHaveValue(
            "From May",
        );
        expect(personNow(SARAH.id).detail.staff.status).toBe("ACTIVE");
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("deactivates only after the second step", async () => {
        const user = await open(ESTHER.id);
        await menu(user, "Deactivate");
        const box = await dialog("Deactivate Staff");
        await pickReason(user, box, "Resigned");
        const saves = staffCalls.recordSaves();
        const submit = { name: "Deactivate Staff" };
        await user.click(box.getByRole("button", submit));
        const title = `Deactivate ${ESTHER.name}?`;
        let sure = await dialog(title);
        expect(sure.getByText(/This is permanent/)).toBeVisible();
        await user.click(sure.getByRole("button", { name: /^(No|Cancel)/ }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(saves).toEqual([]);

        await user.click(box.getByRole("button", submit));
        sure = await dialog(title);
        await user.click(sure.getByRole("button", { name: "Yes, Deactivate" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(saves).toEqual([`POST /${ESTHER.id}/deactivate`]);
        expect(personNow(ESTHER.id).detail.staff.status).toBe("DEACTIVATED");
    });

    it("cancels a scheduled change, and the status never changes", async () => {
        const user = await open(NNEKA.id);
        await user.click(await findButton("Cancel change"));
        const box = await dialog("Cancel the scheduled deactivation?");
        expect(box.getByText(/restores their access/)).toBeVisible();
        await user.click(
            box.getByRole("button", { name: "Yes, Cancel Change" }),
        );
        await waitFor(() =>
            expect(screen.queryByText(/Deactivation scheduled/)).toBeNull(),
        );
        expect(personNow(NNEKA.id).detail.staff.status).toBe("ACTIVE");
    });

    it("offers only Reinstate for a suspended person with a scheduled change", async () => {
        const user = await open(mockStaffId(5));
        expect(await screen.findByText(/Deactivation scheduled/)).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Cancel change" }),
        ).toBeNull();
        await menu(user, "Reinstate");
        const box = await dialog("Reinstate Femi Adeyemi?");
        expect(
            box.getByText(/also cancels the deactivation scheduled/),
        ).toBeVisible();
    });

    it("sends nothing when someone else acted first", async () => {
        const user = await open(ESTHER.id);
        await menu(user, "Suspend");
        const box = await dialog("Suspend Staff");
        await pickReason(user, box, "Extended leave");
        const { detail } = personNow(ESTHER.id);
        detail.staff.status = "DEACTIVATED";
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", { name: "Suspend Staff" }));
        expect(await screen.findByText("Deactivation details")).toBeVisible();
        expect(saves).toEqual([]);
        expect(notify.success).not.toHaveBeenCalled();
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });
});

describe("the tabs", () => {
    it("shows competencies with the required mark", async () => {
        const user = await open(ESTHER.id, { search: "?tab=competencies" });
        await user.click(await findButton(/Medication Administration/));
        expect(
            screen.getByText("Their staff type requires this."),
        ).toBeVisible();
    });

    it("shows certificates, expired ones too, with the file", async () => {
        const user = await open(ESTHER.id, { search: "?tab=certificates" });
        const card = await findButton(/Basic Life Support/);
        expect(card).toHaveTextContent("Approved");
        expect(card).toHaveTextContent("Expired");
        expect(
            screen.getByText("The files cannot be opened here yet."),
        ).toBeVisible();
        await user.click(card);
        expect(screen.getByText("BLS-20418")).toBeVisible();
        expect(
            screen.getAllByText("basic-life-support.pdf (1.1 MB)"),
        ).toHaveLength(2);
    });

    it("shows a supervisor the Overview for ?tab=wallet, with no wallet call", async () => {
        const reads = staffCalls.recordReads();
        await open(NNEKA.id, { search: "?tab=wallet" });
        expect(await screen.findByText("Personal information")).toBeVisible();
        await settled();
        expect(screen.queryByRole("tab", { name: /Wallets/ })).toBeNull();
        expect(reads.filter(path => path.includes("wallet"))).toEqual([]);
    });

    it("shows the wallet, and changes the frequency of an unchecked account", async () => {
        const sola = SOLA.id;
        const user = await open(sola, { search: "?tab=wallet" });
        expect(await screen.findByText("On hold")).toBeVisible();
        expect(screen.getByText("Pending check")).toBeVisible();
        expect(
            screen.getByText("The bank could not find this account."),
        ).toBeVisible();
        await user.click(button("Change frequency"));
        const box = await dialog("Change Payout Frequency");
        await user.click(box.getByLabelText(/Payout Frequency/));
        await user.click(
            await screen.findByRole("option", { name: "Monthly" }),
        );
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(personNow(sola).wallet.bank?.payoutFrequency).toBe("MONTHLY");
    });

    it("has no frequency control without a bank account", async () => {
        await open(GRACE.id, { search: "?tab=wallet" });
        expect(
            await screen.findByText(
                "The carer adds their bank account in the app.",
            ),
        ).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Change frequency" }),
        ).toBeNull();
    });

    it("says why when the bank account went away meanwhile", async () => {
        const user = await open(ESTHER.id, { search: "?tab=wallet" });
        await user.click(await findButton("Change frequency"));
        const box = await dialog("Change Payout Frequency");
        await user.click(box.getByLabelText(/Payout Frequency/));
        await user.click(await screen.findByRole("option", { name: "Daily" }));
        staffCalls.failWith(
            "put",
            "/:id/payout-schedule",
            409,
            "NO_BANK_ACCOUNT",
        );
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        expect(
            await box.findByText(/no longer has a bank account/),
        ).toBeVisible();
        expect(notify.success).not.toHaveBeenCalled();
    });
});

/** Coming back to the tab asks for everything again. */
const comeBack = () =>
    act(async () => {
        window.dispatchEvent(new Event("visibilitychange"));
    });
const clash = async () =>
    within(
        await screen.findByRole("alertdialog", {
            name: "Someone else changed this record",
        }),
    );

describe("loading trouble (AC-3)", () => {
    it("keeps the profile when a refresh fails, and says so", async () => {
        await open(ESTHER.id);
        await screen.findByText("Personal information");
        await settled();
        staffCalls.failWith("get", "/:id", 500);
        await comeBack();
        expect(
            (await screen.findAllByText("This page could not refresh"))[0],
        ).toBeVisible();
        expect(screen.getByText("Personal information")).toBeVisible();
    });

    it("takes the profile away when access is refused later", async () => {
        await open(ESTHER.id);
        await screen.findByText("Personal information");
        await settled();
        staffCalls.failWith("get", "/:id", 403, "FORBIDDEN");
        await comeBack();
        await waitFor(() =>
            expect(screen.queryByText("Personal information")).toBeNull(),
        );
        expect(screen.queryByText("*******7421")).toBeNull();
    });

    it("lets one tab fail without losing the page", async () => {
        staffCalls.failWith("get", "/:id/wallet", 500);
        await open(ESTHER.id, { search: "?tab=wallet" });
        expect(
            await screen.findByText("We could not load the wallet"),
        ).toBeVisible();
        expect(button("Retry")).toBeVisible();
        expect(
            screen.getByRole("heading", { level: 1, name: ESTHER.name }),
        ).toBeVisible();
    });
});

describe("missing and unknown values (AC-12)", () => {
    it("says Not recorded, and never makes a value up", async () => {
        const { detail } = personNow(GRACE.id);
        Object.assign(detail, { phone: null, ninMasked: null, gender: null });
        detail.staff.status = "ON_LEAVE" as typeof detail.staff.status;
        await open(GRACE.id);
        await screen.findByText("Personal information");
        for (const label of ["Phone number", "NIN", "Gender"])
            expect(
                screen.getByText(label, { selector: "dt" }).parentElement,
            ).toHaveTextContent("Not recorded");
        expect(screen.getAllByText("On leave").length).toBeGreaterThan(0);
        // No action is known to fit, so none is offered.
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });
});

describe("Edit, in the less common cases", () => {
    it("explains why a person with no email cannot be edited (AC-11)", async () => {
        personNow(ESTHER.id).detail.staff.email = null;
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        expect(screen.queryByRole("dialog", { name: "Edit Staff" })).toBeNull();
        expect(
            (await screen.findAllByText(/has no email or role/))[0],
        ).toBeInTheDocument();
    });

    it("keeps the saved archived band until the type changes (AC-9)", async () => {
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff");
        const band = box.getByLabelText(/Pay Band/);
        await waitFor(() => expect(band).toHaveTextContent("Starter Band"));
        const pick = async (type: string) => {
            await user.click(box.getByLabelText(/Staff Type/));
            await user.click(await screen.findByRole("option", { name: type }));
        };
        await pick("Registered Nurse");
        await waitFor(() => expect(band).toHaveTextContent("Nursing Band"));
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
    });

    it("replaces what was typed on Reload, and sends nothing (AC-6)", async () => {
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff");
        personNow(ESTHER.id).detail.staff.fullName = "Changed Elsewhere";
        await user.type(box.getByLabelText(/Full Name/), " Ann");
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await user.click(
            (await clash()).getByRole("button", { name: "Reload" }),
        );
        const again = await dialog("Edit Staff");
        await waitFor(() =>
            expect(again.getByLabelText(/Full Name/)).toHaveValue(
                "Changed Elsewhere",
            ),
        );
        expect(saves).toEqual([]);
    });

    it("saves over the change only on Save anyway (AC-6)", async () => {
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff");
        personNow(ESTHER.id).detail.staff.fullName = "Changed Elsewhere";
        await user.type(box.getByLabelText(/Full Name/), " Ann");
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await user.click(
            (await clash()).getByRole("button", { name: "Save anyway" }),
        );
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(personNow(ESTHER.id).detail.staff.fullName).toBe(
            "Esther Taiwo Ann",
        );
    });

    it("offers only Reload when they were deactivated meanwhile", async () => {
        const user = await open(ESTHER.id);
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff");
        personNow(ESTHER.id).detail.staff.status = "DEACTIVATED";
        await user.type(box.getByLabelText(/Full Name/), " Ann");
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        const ask = await clash();
        expect(ask.queryByRole("button", { name: "Save anyway" })).toBeNull();
        await user.click(ask.getByRole("button", { name: "Reload" }));
        expect(await screen.findByText("Deactivation details")).toBeVisible();
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });
});

describe("actions, in the less common cases", () => {
    it("sends one invitation for two quick clicks (AC-13)", async () => {
        const user = await open(mockStaffId(2));
        await findButton("More actions");
        let release = () => {};
        const held = new Promise<void>(resolve => (release = resolve));
        server.use(
            http.post("*/staff/:id/invitation/resend", async () => {
                await held;
                return HttpResponse.json({
                    emailSent: true,
                    inviteExpiresAt: null,
                });
            }),
        );
        const saves = staffCalls.recordSaves();
        await menu(user, "Resend invitation");
        await waitFor(() => expect(saves).toHaveLength(1));
        await user.click(button("More actions"));
        const again = await screen.findByRole("menuitem", {
            name: "Resend invitation",
        });
        expect(again).toHaveAttribute("aria-disabled", "true");
        release();
        await waitFor(() => expect(notify.success).toHaveBeenCalledTimes(1));
        expect(saves).toHaveLength(1);
    });

    it("does not resend to someone who has just accepted (AC-5)", async () => {
        const user = await open(mockStaffId(2));
        await findButton("More actions");
        personNow(mockStaffId(2)).detail.staff.status = "PENDING_VERIFICATION";
        const saves = staffCalls.recordSaves();
        await menu(user, "Resend invitation");
        expect(
            await screen.findByText("Waiting for an identity check."),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("says when an invitation has no expiry (AC-13)", async () => {
        personNow(mockStaffId(2)).detail.inviteExpiresAt = null;
        await open(mockStaffId(2));
        expect(await screen.findByText("Expiry not recorded.")).toBeVisible();
    });

    it("leaves for the list when the person was removed meanwhile", async () => {
        const user = await open(mockStaffId(2));
        await menu(user, "Cancel invitation");
        const box = await dialog("Cancel this invitation?");
        staffCalls.failWith("get", "/:id", 404, "NOT_FOUND");
        const saves = staffCalls.recordSaves();
        await user.click(
            box.getByRole("button", { name: "Yes, Cancel Invitation" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/staff"));
        expect(saves).toEqual([]);
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("reinstates to the status the API gives (AC-14)", async () => {
        personNow(mockStaffId(4)).before = "PENDING_VERIFICATION";
        const user = await open(mockStaffId(4));
        await menu(user, "Reinstate");
        const box = await dialog("Reinstate Uche Bello?");
        await user.click(box.getByRole("button", { name: "Reinstate" }));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Uche Bello is pending verification",
                expect.any(String),
            ),
        );
        expect(
            await screen.findByText("Waiting for an identity check."),
        ).toBeVisible();
    });

    it("never repeats a suspension whose answer was lost (AC-6)", async () => {
        const user = await open(ESTHER.id);
        await menu(user, "Suspend");
        const box = await dialog("Suspend Staff");
        await pickReason(user, box, "Extended leave");
        staffCalls.loseAnswer("post", "/:id/suspend");
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", { name: "Suspend Staff" }));
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(saves).toHaveLength(1);
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("refuses a deactivation during a visit, back on the filled form (AC-17)", async () => {
        const user = await open(SARAH.id);
        await menu(user, "Deactivate");
        const box = await dialog("Deactivate Staff");
        await pickReason(user, box, "Resigned");
        await user.click(box.getByRole("button", { name: "Deactivate Staff" }));
        await user.click(
            (await dialog("Deactivate Sarah Eze?")).getByRole("button", {
                name: "Yes, Deactivate",
            }),
        );
        expect(await box.findByText(/on a visit right now/)).toBeVisible();
        expect(box.getByLabelText(/^Reason/)).toHaveTextContent("Resigned");
    });

    it("gives no link to visits to someone who may not see them (AC-17, AC-18)", async () => {
        const stopped = personNow(ESTHER.id).detail;
        stopped.staff.status = "SUSPENDED";
        await open(ESTHER.id, { email: WRITER });
        expect(
            await screen.findByText(/upcoming visit needs another person/),
        ).toBeVisible();
        expect(
            screen.queryByRole("link", { name: /upcoming visits/ }),
        ).toBeNull();
    });

    it("moves focus to the page title when a menu dialog closes", async () => {
        const user = await open(ESTHER.id);
        await menu(user, "Suspend");
        await dialog("Suspend Staff");
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });
});

describe("the tabs, in the less common cases", () => {
    it.each([
        ["competencies", "No competencies yet"],
        ["certificates", "No certificates yet"],
    ])("says when there are no %s", async (tab, title) => {
        await open(mockStaffId(2), { search: `?tab=${tab}` });
        expect(await screen.findByText(title)).toBeVisible();
    });

    it("says Not reviewed for a certificate with no review (AC-20)", async () => {
        personNow(ESTHER.id).certificates[1].reviewStatus = null;
        await open(ESTHER.id, { search: "?tab=certificates" });
        const card = await findButton(/Infection Prevention/);
        expect(card).toHaveTextContent("Not reviewed");
        expect(card).toHaveTextContent("No expiry");
    });

    it("says Not recorded for a balance the API left out, never zero (AC-21)", async () => {
        Object.assign(personNow(ESTHER.id).wallet, {
            onHold: null,
            currency: "USD",
        });
        await open(ESTHER.id, { search: "?tab=wallet" });
        const box = (label: string) =>
            screen.getByText(label, { selector: "dt" }).parentElement;
        await screen.findByText("On hold");
        expect(box("On hold")).toHaveTextContent("Not recorded");
        expect(box("Total earned")).not.toHaveTextContent("₦");
        expect(
            screen
                .getAllByRole("row")
                .slice(1)
                .map(row => row.textContent?.match(/PAY-2026-\d{5}/)?.[0]),
        ).toEqual(["PAY-2026-00128", "PAY-2026-00121"]);
    });

    it("gives a reader the wallet without the frequency control (AC-4)", async () => {
        await open(ESTHER.id, { search: "?tab=wallet", email: READ_ONLY });
        expect(await screen.findByText("Weekly")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Change frequency" }),
        ).toBeNull();
    });

    const chooseMonthly = async () => {
        const user = await open(SOLA.id, { search: "?tab=wallet" });
        await user.click(await findButton("Change frequency"));
        const box = await dialog("Change Payout Frequency");
        await user.click(box.getByLabelText(/Payout Frequency/));
        await user.click(
            await screen.findByRole("option", { name: "Monthly" }),
        );
        return { user, box, save: { name: "Save Changes" } };
    };

    it("asks first when the frequency changed meanwhile (AC-6)", async () => {
        const { user, box, save } = await chooseMonthly();
        personNow(SOLA.id).wallet.bank!.payoutFrequency = "DAILY";
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", save));
        await user.click(
            (await clash()).getByRole("button", { name: "Reload" }),
        );
        const again = await dialog("Change Payout Frequency");
        await waitFor(() =>
            expect(again.getByLabelText(/Payout Frequency/)).toHaveTextContent(
                "Daily",
            ),
        );
        expect(saves).toEqual([]);
    });

    it("offers only Reload once the bank account is gone", async () => {
        const { user, box, save } = await chooseMonthly();
        personNow(SOLA.id).wallet.bank = null;
        await user.click(box.getByRole("button", save));
        const ask = await clash();
        expect(ask.queryByRole("button", { name: "Save anyway" })).toBeNull();
        await user.click(ask.getByRole("button", { name: "Reload" }));
        expect(await screen.findByText("No bank account yet")).toBeVisible();
    });

    it("treats a 500 as a lost answer, and sends once (money rule)", async () => {
        const { user, box, save } = await chooseMonthly();
        staffCalls.failWith("put", "/:id/payout-schedule", 500);
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", save));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        expect(saves).toHaveLength(1);
    });
});

it("keeps the seed for visits that these tests rely on", () => {
    const has = (id: string, status: string) =>
        getMockStore().visits.some(
            ({ detail }) => detail.carer?.id === id && detail.status === status,
        );
    expect(has(SARAH.id, "ACTIVE")).toBe(true);
    expect(has(ESTHER.id, "ACTIVE")).toBe(false);
    expect(has(ESTHER.id, "UPCOMING")).toBe(true);
});
