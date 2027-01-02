import { screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { format, parseISO } from "date-fns";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { notFoundPage } from "@/features/patients/components/patients.test-utils";
import type { Permission } from "@/features/permissions/types";
import { renderTenants } from "@/features/tenants/components/tenants.test-utils";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { BillingRateDetailScreen } from "./BillingRateDetailScreen";

// covers: spec 0025, Figma 4604:120415 (no change waiting), 4604:120549 (one
// waiting), the update dialog 4604:120732 and the cancel dialog 4604:120807

const ENTERPRISE = "stub-plan-enterprise";
const PROFESSIONAL = "stub-plan-professional";
const RATE_URL = "*/api/v1/admin/sys/billing-rates/:planId";

async function renderScreen(planId: string, permissions?: Permission[]) {
    const user = await renderTenants(
        <BillingRateDetailScreen planId={planId} />,
        { permissions },
    );
    await waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );
    return user;
}

/** What another admin did to a plan's rates since this page opened. */
function elsewhere(change: {
    fee?: number;
    schedule?: { id: string; fee: number };
    unschedule?: boolean;
}) {
    const store = getMockStore();
    const active = store.billingRates.find(
        r => r.planId === ENTERPRISE && r.status === "ACTIVE",
    )!;
    if (change.fee)
        store.billingRates = store.billingRates.map(r =>
            r === active ? { ...r, id: "theirs", monthlyFee: change.fee! } : r,
        );
    if (change.unschedule)
        store.billingRates = store.billingRates.filter(
            r => r.status !== "SCHEDULED",
        );
    if (change.schedule)
        store.billingRates = [
            {
                ...active,
                id: change.schedule.id,
                monthlyFee: change.schedule.fee,
                effectiveDate: "2099-01-01",
                status: "SCHEDULED",
            },
            ...store.billingRates,
        ];
}

/** Counts the saves that reach the API. */
function countSends(method: "post" | "delete") {
    const sent = vi.fn();
    const url = method === "post" ? RATE_URL : `${RATE_URL}/scheduled`;
    server.use(
        http[method](url, () => {
            sent();
        }),
    );
    return sent;
}

const region = (name: string) => within(screen.getByRole("region", { name }));
const value = (card: string, label: string) =>
    region(card).getByText(label, { selector: "dt" }).nextElementSibling;
const history = () =>
    region("Rate configuration history").getAllByRole("row").slice(1);
const button = (name: string) => screen.getByRole("button", { name });

async function pickDay(
    user: ReturnType<typeof userEvent.setup>,
    dialog: ReturnType<typeof within>,
    day: "today" | "next month",
) {
    await user.click(dialog.getByRole("button", { name: /^Effective Date/ }));
    if (day === "next month") {
        await user.click(
            await screen.findByRole("button", { name: /next month/i }),
        );
        await user.click(screen.getByRole("button", { name: /\b15 / }));
        return;
    }
    const today = format(parseISO(toIsoDate(new Date())), "d MMMM yyyy");
    await user.click(
        await screen.findByRole("button", {
            name: new RegExp(`\\b${today}`),
        }),
    );
}

/** Opens Update Rate, sets the monthly fee to 500,000 from today, and saves. */
async function updateToday(user: ReturnType<typeof userEvent.setup>) {
    await user.click(button("Update Rate"));
    const dialog = within(
        await screen.findByRole("dialog", { name: "Update Billing Rate" }),
    );
    const fee = dialog.getByLabelText("Monthly Fee");
    await user.clear(fee);
    await user.type(fee, "500000");
    await pickDay(user, dialog, "today");
    const save = () =>
        user.click(dialog.getByRole("button", { name: "Update Billing Rate" }));
    return { dialog, save };
}

/** The page behind an open dialog is hidden from roles. */
const dialogClosed = () =>
    waitFor(() =>
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );

const confirmCancel = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", {
            name: "Cancel Rate Change",
        }),
    );

afterEach(() => vi.restoreAllMocks());

describe("BillingRateDetailScreen", () => {
    it("shows the current rate, the waiting change and every version", async () => {
        await renderScreen(PROFESSIONAL);

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: /Professional Plan/,
            }),
        ).toBeVisible();
        const now = "Current billing rates";
        expect(value(now, "Plan")).toHaveTextContent("Professional Plan");
        expect(value(now, "Assigned tenants")).toHaveTextContent("2");
        expect(value(now, "Monthly fee")).toHaveTextContent("₦185,000");
        expect(value(now, "Updated by")).toHaveTextContent("John Akinola");
        const next = "Scheduled rate changes";
        expect(value(next, "New monthly fee")).toHaveTextContent("₦190,000");
        expect(value(next, "New overage per carer")).toHaveTextContent("₦800");
        expect(value(next, "Effective date")).toHaveTextContent("27 Jan 2027");

        const rows = history();
        expect(rows).toHaveLength(5);
        expect(rows[0]).toHaveTextContent("Scheduled");
        expect(rows[1]).toHaveTextContent("Active");
        expect(rows[4]).toHaveTextContent("Superseded");
        expect(
            screen.queryByRole("button", { name: "Update Rate" }),
        ).not.toBeInTheDocument();
    });

    it("cancels the waiting change after asking, and keeps the current rate", async () => {
        const user = await renderScreen(PROFESSIONAL);
        await user.click(button("Cancel Scheduled Rate"));
        const dialog = within(
            await screen.findByRole("alertdialog", {
                name: "Cancel Scheduled Rate Change?",
            }),
        );
        await user.click(
            dialog.getByRole("button", { name: "Cancel Rate Change" }),
        );

        expect(
            await screen.findByText(
                "No scheduled rate changes",
                {},
                { timeout: 3000 },
            ),
        ).toBeInTheDocument();
        await dialogClosed();
        expect(history()).toHaveLength(4);
        expect(value("Current billing rates", "Monthly fee")).toHaveTextContent(
            "₦185,000",
        );
        // The Cancel button is gone, so focus lands on the page title.
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
        expect(button("Update Rate")).toBeInTheDocument();
    });

    it("schedules an update with a later date", async () => {
        const user = await renderScreen(ENTERPRISE);
        await user.click(button("Update Rate"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Update Billing Rate" }),
        );
        expect(dialog.getByLabelText("Plan Name")).toBeDisabled();
        expect(dialog.getByLabelText("Plan Name")).toHaveValue("Enterprise");
        const fee = dialog.getByLabelText("Monthly Fee");
        expect(fee).toHaveValue("₦450,000");
        await user.clear(fee);
        await user.type(fee, "500000");
        await pickDay(user, dialog, "next month");
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );

        await screen.findByRole(
            "button",
            { name: "Cancel Scheduled Rate" },
            { timeout: 3000 },
        );
        expect(
            value("Scheduled rate changes", "New monthly fee"),
        ).toHaveTextContent("₦500,000");
        expect(value("Current billing rates", "Monthly fee")).toHaveTextContent(
            "₦450,000",
        );
        expect(history()).toHaveLength(5);
    });

    it("applies an update dated today at once", async () => {
        const user = await renderScreen(ENTERPRISE);
        await user.click(button("Update Rate"));
        const dialog = within(
            await screen.findByRole("dialog", { name: "Update Billing Rate" }),
        );
        const fee = dialog.getByLabelText("Monthly Fee");
        await user.clear(fee);
        await user.type(fee, "500000");
        await pickDay(user, dialog, "today");
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );

        await waitFor(
            () =>
                expect(
                    value("Current billing rates", "Monthly fee"),
                ).toHaveTextContent("₦500,000"),
            { timeout: 3000 },
        );
        expect(history()[0]).toHaveTextContent("Active");
        expect(history()[1]).toHaveTextContent("Superseded");
        expect(
            screen.getByText("No scheduled rate changes"),
        ).toBeInTheDocument();
    });

    it("drops the edits on Cancel", async () => {
        const user = await renderScreen(ENTERPRISE);
        await user.click(button("Update Rate"));
        await user.type(await screen.findByLabelText("Annual Fee"), "9");
        await user.click(button("Cancel"));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        await user.click(button("Update Rate"));
        expect(await screen.findByLabelText("Annual Fee")).toHaveValue(
            "₦4,860,000",
        );
    });

    it("offers a first rate when the plan has none", async () => {
        getMockStore().billingRates = [];
        await renderScreen(ENTERPRISE);
        expect(screen.getByText("No active billing rate")).toBeInTheDocument();
        expect(screen.getByText("No rate versions yet")).toBeInTheDocument();
        expect(button("Configure Rate")).toBeInTheDocument();
    });

    // covers: AC-7
    it("keeps the waiting change when the question is dismissed", async () => {
        const user = await renderScreen(PROFESSIONAL);
        await user.click(button("Cancel Scheduled Rate"));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Cancel",
            }),
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(history()).toHaveLength(5);
        expect(button("Cancel Scheduled Rate")).toBeInTheDocument();
    });

    it("warns that cancelling a first rate leaves the plan without one", async () => {
        const store = getMockStore();
        store.billingRates = store.billingRates.filter(
            rate => rate.status === "SCHEDULED",
        );
        const user = await renderScreen(PROFESSIONAL);
        expect(
            screen.getByText(
                "This plan's first rate has not taken effect yet.",
            ),
        ).toBeInTheDocument();
        await user.click(button("Cancel Scheduled Rate"));
        const dialog = await screen.findByRole("alertdialog");
        expect(dialog).toHaveTextContent("The plan will have no billing rate.");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel Rate Change" }),
        );
        expect(
            await screen.findByText(
                "No rate versions yet",
                {},
                { timeout: 3000 },
            ),
        ).toBeInTheDocument();
        await dialogClosed();
        expect(button("Configure Rate")).toBeInTheDocument();
    });

    it("hides the actions without write access", async () => {
        await renderScreen(PROFESSIONAL, ["SUBSCRIPTION_BILLING.read"]);
        expect(history()).toHaveLength(5);
        expect(
            screen.queryByRole("button", { name: /Update|Cancel|Configure/ }),
        ).not.toBeInTheDocument();
    });

    it("shows not found for an unknown plan", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderTenants(<BillingRateDetailScreen planId="nope" />);
        expect(await notFoundPage()).toBeInTheDocument();
    });

    it("sorts the versions newest first, whatever order the API sends", async () => {
        getMockStore().billingRates.reverse();
        await renderScreen(PROFESSIONAL);
        expect(history()[0]).toHaveTextContent("27 Jan 2027");
        expect(history()[4]).toHaveTextContent("20 Apr 2026");
    });

    it("asks before replacing a rate someone else set", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { save } = await updateToday(user);
        elsewhere({ fee: 470000 });
        await save();

        expect(
            await screen.findByText("Someone else changed this record"),
        ).toBeInTheDocument();
        expect(sent).not.toHaveBeenCalled();
        await user.click(button("Save anyway"));
        await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
        await waitFor(() =>
            expect(
                value("Current billing rates", "Monthly fee"),
            ).toHaveTextContent("₦500,000"),
        );
    });

    it("sends nothing on Reload, and shows the other admin's rate", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { save } = await updateToday(user);
        elsewhere({ schedule: { id: "theirs", fee: 480000 } });
        await save();

        await screen.findByText("Someone else changed this record");
        // Only one change can wait, so saving anyway could not work.
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).not.toBeInTheDocument();
        await user.click(button("Reload"));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(
            value("Scheduled rate changes", "New monthly fee"),
        ).toHaveTextContent("₦480,000");
        expect(sent).not.toHaveBeenCalled();
    });

    it("sends nothing when the rate cannot be read again", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(ENTERPRISE);
        const { save } = await updateToday(user);
        const sent = countSends("post");
        server.use(http.get(RATE_URL, () => HttpResponse.error()));
        await save();
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        expect(screen.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
    });

    it("does not send again after a lost answer that was saved", async () => {
        const error = vi.spyOn(notify, "error");
        const success = vi.spyOn(notify, "success");
        const user = await renderScreen(ENTERPRISE);
        const { save } = await updateToday(user);
        const sent = vi.fn();
        server.use(
            http.post(RATE_URL, async ({ request }) => {
                sent();
                const input = (await request.json()) as { monthlyFee: number };
                const store = getMockStore();
                store.billingRates = store.billingRates.map(rate =>
                    rate.planId === ENTERPRISE && rate.status === "ACTIVE"
                        ? { ...rate, ...input, id: "mine" }
                        : rate,
                );
                return HttpResponse.json({}, { status: 500 });
            }),
        );
        await save();
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        await waitFor(() =>
            expect(screen.getByLabelText("Monthly Fee")).toBeEnabled(),
        );
        await save();
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Billing rate updated",
                expect.any(String),
            ),
        );
        expect(sent).toHaveBeenCalledTimes(1);
    });

    it("does not cancel a scheduled rate that someone replaced", async () => {
        const warning = vi.spyOn(notify, "warning");
        elsewhere({ schedule: { id: "first", fee: 460000 } });
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("delete");
        await user.click(button("Cancel Scheduled Rate"));
        elsewhere({ unschedule: true });
        elsewhere({ schedule: { id: "second", fee: 490000 } });
        await confirmCancel(user);

        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith(
                "Someone else changed the scheduled rate",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(
                value("Scheduled rate changes", "New monthly fee"),
            ).toHaveTextContent("₦490,000"),
        );
    });

    it("says so when the scheduled rate is no longer waiting", async () => {
        const warning = vi.spyOn(notify, "warning");
        const user = await renderScreen(PROFESSIONAL);
        const sent = countSends("delete");
        await user.click(button("Cancel Scheduled Rate"));
        elsewhere({ unschedule: true });
        await confirmCancel(user);
        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith(
                "This rate is no longer waiting",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        expect(
            await screen.findByText("No scheduled rate changes"),
        ).toBeVisible();
    });
});
