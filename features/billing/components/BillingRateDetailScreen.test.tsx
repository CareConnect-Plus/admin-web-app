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

const startQuestion = async (title = "Change this price today?") =>
    within(await screen.findByRole("alertdialog", { name: title }));
const startToday = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(
        (await startQuestion()).getByRole("button", { name: "Start today" }),
    );
const linesOf = (question: ReturnType<typeof within>) =>
    question
        .getAllByRole("listitem")
        .map((item: HTMLElement) => item.textContent);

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

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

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
        await startToday(user);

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
        // The question starts from their price, not the one the form opened on.
        const question = await startQuestion();
        expect(linesOf(question)).toEqual([
            "Monthly fee: from ₦470,000 to ₦500,000",
        ]);
        expect(sent).not.toHaveBeenCalled();
        await startToday(user);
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
        await startToday(user);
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

    // covers: AC-15
    it("counts a change that is already gone as cancelled", async () => {
        const success = vi.spyOn(notify, "success");
        const user = await renderScreen(PROFESSIONAL);
        const sent = countSends("delete");
        await user.click(button("Cancel Scheduled Rate"));
        elsewhere({ unschedule: true });
        await confirmCancel(user);
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Scheduled rate change cancelled",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        await dialogClosed();
        expect(
            await screen.findByText("No scheduled rate changes"),
        ).toBeVisible();
    });

    it("settles a cancel whose answer was lost on the next try", async () => {
        const error = vi.spyOn(notify, "error");
        const success = vi.spyOn(notify, "success");
        const user = await renderScreen(PROFESSIONAL);
        const sent = vi.fn();
        server.use(
            http.delete(`${RATE_URL}/scheduled`, () => {
                sent();
                elsewhere({ unschedule: true });
                return HttpResponse.json({}, { status: 503 });
            }),
        );
        await user.click(button("Cancel Scheduled Rate"));
        await confirmCancel(user);
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        await waitFor(() => expect(button("Cancel Rate Change")).toBeEnabled());
        await confirmCancel(user);
        await waitFor(() => expect(success).toHaveBeenCalledTimes(1));
        expect(sent).toHaveBeenCalledTimes(1);
    });

    it.each(["before the cancel is sent", "while it is being sent"])(
        "says the rate has started when that happens %s",
        async when => {
            const warning = vi.spyOn(notify, "warning");
            const user = await renderScreen(PROFESSIONAL);
            const start = () => {
                const store = getMockStore();
                store.billingRates = store.billingRates.map(rate => {
                    if (rate.planId !== PROFESSIONAL) return rate;
                    if (rate.status === "SCHEDULED")
                        return { ...rate, status: "ACTIVE" as const };
                    return { ...rate, status: "SUPERSEDED" as const };
                });
            };
            const sent = vi.fn();
            server.use(
                http.delete(`${RATE_URL}/scheduled`, () => {
                    sent();
                    start();
                    return HttpResponse.json(
                        { code: "NOTHING_SCHEDULED", message: "Refused." },
                        { status: 409 },
                    );
                }),
            );
            const early = when.startsWith("before");
            await user.click(button("Cancel Scheduled Rate"));
            if (early) start();
            await confirmCancel(user);
            await waitFor(() =>
                expect(warning).toHaveBeenCalledWith(
                    "This rate has already started",
                    expect.any(String),
                ),
            );
            expect(sent).toHaveBeenCalledTimes(early ? 0 : 1);
            await dialogClosed();
            expect(
                value("Current billing rates", "Monthly fee"),
            ).toHaveTextContent("₦190,000");
        },
    );

    // covers: AC-10
    it("asks before a price changes today, and Cancel keeps the form", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { dialog, save } = await updateToday(user);
        await save();
        const question = await startQuestion();
        expect(
            question.getByText(
                "2 organisations are on this plan. The rate starts today and cannot be cancelled.",
            ),
        ).toBeVisible();
        expect(linesOf(question)).toEqual([
            "Monthly fee: from ₦450,000 to ₦500,000",
        ]);
        await user.click(question.getByRole("button", { name: "Cancel" }));
        await dialogClosed();
        expect(sent).not.toHaveBeenCalled();
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
        expect(
            dialog.getByRole("button", { name: /^Effective Date/ }),
        ).not.toHaveTextContent(/choose|select/i);
    });

    it("saves a price that starts today at once when nobody is on the plan", async () => {
        const store = getMockStore();
        store.plans = store.plans.map(plan =>
            plan.id === ENTERPRISE ? { ...plan, assignedTenants: 0 } : plan,
        );
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { save } = await updateToday(user);
        await save();
        await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("starts the checks again when the rate changed during the question", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { save } = await updateToday(user);
        await save();
        await startQuestion();
        elsewhere({ fee: 470000 });
        await startToday(user);

        await screen.findByText("Someone else changed this record");
        await user.click(button("Save anyway"));
        expect(linesOf(await startQuestion())).toEqual([
            "Monthly fee: from ₦470,000 to ₦500,000",
        ]);
        expect(sent).not.toHaveBeenCalled();
        await startToday(user);
        await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
    });

    // covers: AC-19
    it("sends nothing when the day ends during the question", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        // 23:59 in Lagos.
        vi.setSystemTime(`${toIsoDate(new Date())}T22:59:00Z`);
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { dialog, save } = await updateToday(user);
        await save();
        await startQuestion();
        vi.setSystemTime(Date.now() + 2 * 60 * 1000);
        await startToday(user);
        expect(
            await dialog.findByText("Choose today or a later date"),
        ).toBeVisible();
        expect(sent).not.toHaveBeenCalled();
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
    });

    // covers: AC-14, AC-6
    it("refuses prices the plan already has, then compares with those", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { dialog, save } = await updateToday(user);
        elsewhere({ fee: 500000 });
        await save();
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "This plan already has these prices",
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        const submit = () =>
            dialog.getByRole("button", { name: "Update Billing Rate" });
        await waitFor(() =>
            expect(submit()).toHaveAttribute("aria-disabled", "true"),
        );
        // The price this form opened with is a change again.
        const fee = dialog.getByLabelText("Monthly Fee");
        await user.clear(fee);
        await user.type(fee, "450000");
        expect(submit()).not.toHaveAttribute("aria-disabled", "true");
    });

    // covers: AC-12
    it("marks an archived plan", async () => {
        await renderScreen("stub-plan-legacy");
        expect(screen.getByText("Archived")).toBeVisible();
    });
});

/** Answers the next saves or cancels with an error, after `first` happened. */
function refuse(
    method: "post" | "delete",
    status: number,
    message: string,
    first: () => void = () => {},
) {
    const sent = vi.fn();
    const url = method === "post" ? RATE_URL : `${RATE_URL}/scheduled`;
    server.use(
        http[method](url, () => {
            sent();
            first();
            return HttpResponse.json({ error: "REFUSED", message }, { status });
        }),
    );
    return sent;
}

const setTenants = (assignedTenants: number) => {
    const store = getMockStore();
    store.plans = store.plans.map(plan =>
        plan.id === ENTERPRISE ? { ...plan, assignedTenants } : plan,
    );
};

describe("BillingRateDetailScreen: the starts today question (AC-10)", () => {
    it("starts on Cancel, and Escape keeps the form and sends nothing", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { dialog, save } = await updateToday(user);
        await save();
        const question = await startQuestion();
        await waitFor(() =>
            expect(
                question.getByRole("button", { name: "Cancel" }),
            ).toHaveFocus(),
        );
        await user.keyboard("{Escape}");
        await dialogClosed();
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
        expect(sent).not.toHaveBeenCalled();
    });

    it.each([
        [0, 1, "1 organisation is on this plan."],
        [2, 3, "3 organisations are on this plan."],
    ])(
        "counts the organisations now: %i when opened, %i since",
        async (before, now, words) => {
            setTenants(before);
            const user = await renderScreen(ENTERPRISE);
            const { save } = await updateToday(user);
            setTenants(now);
            await save();
            expect(
                (await startQuestion()).getByText(words, { exact: false }),
            ).toBeVisible();
        },
    );

    it("asks nothing when the last organisation left meanwhile", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { save } = await updateToday(user);
        setTenants(0);
        await save();
        await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("sends nothing when the rate cannot be read after confirming", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { dialog, save } = await updateToday(user);
        await save();
        await startQuestion();
        server.use(http.get(RATE_URL, () => HttpResponse.error()));
        await startToday(user);
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
    });

    it("only offers Reload when a change was scheduled during the question", async () => {
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        const { save } = await updateToday(user);
        await save();
        await startQuestion();
        elsewhere({ schedule: { id: "theirs", fee: 480000 } });
        await startToday(user);
        await screen.findByText("Someone else changed this record");
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).not.toBeInTheDocument();
        expect(sent).not.toHaveBeenCalled();
    });

    it("asks as a change when someone else set the first rate meanwhile", async () => {
        const store = getMockStore();
        const rates = store.billingRates;
        store.billingRates = rates.filter(r => r.planId !== ENTERPRISE);
        const user = await renderScreen(ENTERPRISE);
        const sent = countSends("post");
        await user.click(button("Configure Rate"));
        const dialog = within(
            await screen.findByRole("dialog", {
                name: "Configure Billing Rate",
            }),
        );
        await user.type(dialog.getByLabelText("Monthly Fee"), "500000");
        await user.type(dialog.getByLabelText("Annual Fee"), "4860000");
        await user.type(dialog.getByLabelText("Overage per Patient"), "400");
        await user.type(dialog.getByLabelText("Overage per Carer"), "600");
        await pickDay(user, dialog, "today");
        store.billingRates = rates;
        await user.click(
            dialog.getByRole("button", { name: "Configure Billing Rate" }),
        );

        await screen.findByText("Someone else changed this record");
        await user.click(button("Save anyway"));
        expect(linesOf(await startQuestion())).toEqual([
            "Monthly fee: from ₦450,000 to ₦500,000",
        ]);
        expect(sent).not.toHaveBeenCalled();
    });
});

describe("BillingRateDetailScreen: a save the server refuses", () => {
    it("says why when a change was scheduled between the read and the save (AC-13)", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(ENTERPRISE);
        const { dialog, save } = await updateToday(user);
        const sent = refuse("post", 409, "A change is already waiting.", () =>
            elsewhere({ schedule: { id: "theirs", fee: 480000 } }),
        );
        await save();
        await startToday(user);
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith("A change is already waiting."),
        );
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");

        // The next try finds their change, and sends nothing more.
        await waitFor(() =>
            expect(dialog.getByLabelText("Monthly Fee")).toBeEnabled(),
        );
        await save();
        await screen.findByText("Someone else changed this record");
        expect(sent).toHaveBeenCalledTimes(1);
    });

    it("shows a refused date beside its box (AC-16)", async () => {
        const user = await renderScreen(ENTERPRISE);
        const { dialog, save } = await updateToday(user);
        refuse("post", 400, "The effective date must be today or later.");
        await save();
        await startToday(user);
        const text = await dialog.findByText(
            "The effective date must be today or later.",
        );
        expect(text).toBeVisible();
        expect(
            dialog.getByRole("button", { name: /^Effective Date/ }),
        ).toHaveAccessibleDescription(
            "The effective date must be today or later.",
        );
    });

    it("changes nothing when the admin lost the right to write (AC-8)", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(ENTERPRISE);
        const { dialog, save } = await updateToday(user);
        refuse("post", 403, "You don't have access to this.");
        await save();
        await startToday(user);
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "You don't have access to this.",
            ),
        );
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
    });

    it("asks again before resending when a lost save did not go through (AC-16)", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(ENTERPRISE);
        const { dialog, save } = await updateToday(user);
        const sent = refuse("post", 503, "Down.");
        await save();
        await startToday(user);
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        expect(sent).toHaveBeenCalledTimes(1);
        await waitFor(() =>
            expect(
                dialog.getByRole("button", { name: "Cancel" }),
            ).toBeEnabled(),
        );
        await save();
        await startQuestion();
        expect(sent).toHaveBeenCalledTimes(1);
    });
});

describe("BillingRateDetailScreen: a cancel the server refuses (AC-15)", () => {
    it("counts as cancelled when another admin cancelled it first", async () => {
        const success = vi.spyOn(notify, "success");
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(PROFESSIONAL);
        refuse("delete", 409, "Nothing is scheduled.", () =>
            elsewhere({ unschedule: true }),
        );
        await user.click(button("Cancel Scheduled Rate"));
        await confirmCancel(user);
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Scheduled rate change cancelled",
                expect.any(String),
            ),
        );
        expect(error).not.toHaveBeenCalled();
        await dialogClosed();
        expect(
            await screen.findByText("No scheduled rate changes"),
        ).toBeVisible();
    });

    it("keeps the question open with the reason while the change still waits", async () => {
        const error = vi.spyOn(notify, "error");
        const success = vi.spyOn(notify, "success");
        const user = await renderScreen(PROFESSIONAL);
        refuse("delete", 403, "You don't have access to this.");
        await user.click(button("Cancel Scheduled Rate"));
        await confirmCancel(user);
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "You don't have access to this.",
            ),
        );
        expect(screen.getByRole("alertdialog")).toBeVisible();
        expect(success).not.toHaveBeenCalled();
    });

    it("sends nothing when the rate cannot be read first", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen(PROFESSIONAL);
        const sent = countSends("delete");
        await user.click(button("Cancel Scheduled Rate"));
        server.use(http.get(RATE_URL, () => HttpResponse.error()));
        await confirmCancel(user);
        await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
        expect(sent).not.toHaveBeenCalled();
        expect(screen.getByRole("alertdialog")).toBeVisible();
    });
});
