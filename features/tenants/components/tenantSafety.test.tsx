import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Permission } from "@/features/permissions/types";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";

import {
    goTo,
    Pages,
    renderTenants,
    tenantNow,
    TENANTS_URL,
} from "./tenants.test-utils";
import { TenantDetailScreen } from "./TenantDetailScreen";

// covers: spec 0029 AC-6, AC-7 and AC-13 to AC-17 on the tenant page: the
// clash and loss dialogs, the plan change, the extend check, Record Payment

const ID = "stub-Ten-1005";
const WRITER: Permission[] = [
    "TENANT_MANAGEMENT.read",
    "TENANT_MANAGEMENT.write",
];

const success = vi.spyOn(notify, "success");
const failure = vi.spyOn(notify, "error");
/** The body of every change sent, by the end of its path. */
let sent: { path: string; body: Record<string, unknown> }[] = [];

beforeEach(() => {
    success.mockClear();
    failure.mockClear();
    sent = [];
    server.events.on("request:start", async ({ request }) => {
        if (request.method === "GET" || !request.url.includes("/sys/tenants"))
            return;
        const path = new URL(request.url).pathname.split(`${ID}/`)[1];
        sent.push({ path, body: await request.clone().json() });
    });
});
afterEach(() => {
    server.events.removeAllListeners();
});

async function open(item: string, permissions?: Permission[]) {
    const user = await renderTenants(<TenantDetailScreen tenantId={ID} />, {
        permissions,
    });
    await reopen(user, item);
    return user;
}
async function reopen(user: UserEvent, item: string) {
    await user.click(
        await screen.findByRole("button", { name: "More actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: item }));
    await screen.findByRole("dialog");
    await waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );
}
const press = async (user: UserEvent, name: string) =>
    user.click(await screen.findByRole("button", { name }));
const toast = (title: string) =>
    waitFor(() =>
        expect(success).toHaveBeenCalledWith(title, expect.any(String)),
    );
const ask = (name: string) => screen.findByRole("alertdialog", { name });
const patients = () => screen.getByLabelText("Maximum Active Patients");
async function limitTo(user: UserEvent, limit: string) {
    await user.clear(patients());
    await user.type(patients(), limit);
}

describe("Subscription Configuration: someone else's change", () => {
    it("saves my limit and keeps the moved renewal date", async () => {
        const user = await open("Subscription configuration");
        tenantNow(1005).tenant.renewalDate = "2027-02-28";
        await limitTo(user, "1800");
        await press(user, "Save Configuration");

        await ask("Someone else changed this record");
        expect(sent).toEqual([]);
        await press(user, "Save anyway");
        await toast("Subscription configuration saved");
        expect(sent).toHaveLength(1);
        expect(sent[0].body).toMatchObject({
            maxPatients: 1800,
            renewalDate: "2027-02-28",
        });
    });

    it("only offers Reload once the plan changed, and shows it", async () => {
        const user = await open("Subscription configuration");
        const now = tenantNow(1005);
        now.tenant.planCode = "PROFESSIONAL";
        now.subscription.maxPatients = 1300;
        await limitTo(user, "1800");
        await press(user, "Save Configuration");

        await ask("Someone else changed this record");
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).toBeNull();
        await press(user, "Reload");
        await waitFor(() => expect(patients()).toHaveValue("1300"));
        expect(
            await screen.findByRole("radio", { name: /Professional/ }),
        ).toBeChecked();
        expect(sent).toEqual([]);
    });

    it("keeps what I type when the page refreshes, and still asks", async () => {
        const user = await open("Subscription configuration");
        await limitTo(user, "1800");
        tenantNow(1005).subscription.maxPatients = 1700;
        document.dispatchEvent(new Event("visibilitychange"));
        window.dispatchEvent(new Event("focus"));
        expect(patients()).toHaveValue("1800");

        await press(user, "Save Configuration");
        await ask("Someone else changed this record");
        await press(user, "Close");
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(patients()).toHaveValue("1800");
        expect(sent).toEqual([]);
    });

    it("saves nothing when the tenant cannot be read", async () => {
        const user = await open("Subscription configuration");
        await limitTo(user, "1800");
        server.use(http.get(`${TENANTS_URL}/:id`, () => HttpResponse.error()));
        await press(user, "Save Configuration");

        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).toEqual([]);
        expect(patients()).toHaveValue("1800");
    });
});

describe("Subscription Configuration: what is taken away", () => {
    it("shows the use, and asks before a limit under it", async () => {
        const user = await open("Subscription configuration");
        expect(patients()).toHaveAccessibleDescription(
            "Leave blank to use the plan’s limit, 2,000. 1,240 active now.",
        );
        await limitTo(user, "1000");
        expect(patients()).toHaveAccessibleDescription(
            /1,240 active now, which is more than this limit/,
        );
        await press(user, "Save Configuration");
        const dialog = within(await ask("Take this away from the tenant?"));
        expect(
            dialog.getByText(
                "The limit will be 1,000 patients, and 1,240 are active now.",
            ),
        ).toBeVisible();

        // Cancel loses nothing.
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(patients()).toHaveValue("1000");
        expect(sent).toEqual([]);

        await press(user, "Save Configuration");
        await press(user, "Save changes");
        await toast("Subscription configuration saved");
        expect(sent[0].body).toMatchObject({ maxPatients: 1000 });
    });

    it("moves to a smaller plan after listing each loss", async () => {
        const user = await open("Subscription configuration");
        await user.click(await screen.findByRole("radio", { name: /Starter/ }));
        expect(patients()).toHaveValue("");
        expect(patients()).toHaveAccessibleDescription(/limit, 250\./);
        expect(
            screen.getByRole("switch", { name: "Advanced Reporting" }),
        ).not.toBeChecked();
        await press(user, "Save Configuration");

        const dialog = await ask("Take this away from the tenant?");
        for (const text of [
            "Training & LMS",
            "Advanced Reporting",
            "IoT Integration",
            /100 carers, and 480 are active now/,
        ])
            expect(within(dialog).getByText(text)).toBeVisible();
        await press(user, "Save changes");
        await toast("Subscription configuration saved");
        expect(sent[0].body).toMatchObject({ planCode: "STARTER" });
        expect(sent[0].body).not.toHaveProperty("maxPatients");
        expect(sent[0].body).not.toHaveProperty("maxCarers");
        expect(tenantNow(1005).tenant.planName).toBe("Starter");
    });

    it("brings back the opened limits with the first plan", async () => {
        const user = await open("Subscription configuration");
        await user.click(await screen.findByRole("radio", { name: /Starter/ }));
        await user.click(screen.getByRole("radio", { name: /Enterprise/ }));
        expect(patients()).toHaveValue("1500");
        expect(
            screen.getByRole("button", { name: "Save Configuration" }),
        ).toHaveAccessibleDescription("No changes yet");
    });

    it("says a new limit is not known without access to plans", async () => {
        const user = await open("Subscription configuration", WRITER);
        expect(screen.queryByRole("radio")).toBeNull();
        expect(screen.getByText(/to change the plan\.$/)).toBeVisible();
        await user.clear(patients());
        await press(user, "Save Configuration");
        const dialog = within(await ask("Take this away from the tenant?"));
        expect(
            dialog.getByText(/The new patient limit is not known/),
        ).toBeVisible();
    });

    it("hides Save when nobody here can choose the missing plan", async () => {
        Object.assign(tenantNow(1005).tenant, {
            planCode: null,
            planName: null,
        });
        await open("Subscription configuration", WRITER);
        expect(screen.getByText(/^No plan is assigned\./)).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Save Configuration" }),
        ).toBeNull();
    });
});

describe("Extend Renewal", () => {
    it("sends nothing when the date moved past the chosen one", async () => {
        const { tenant } = tenantNow(1005);
        tenant.renewalDate = "2099-03-10";
        const user = await open("Extend renewal");
        await user.click(screen.getByLabelText("New Renewal Date"));
        await press(user, "Friday, 20 March 2099").catch(async () =>
            user.click(
                await screen.findByRole("button", {
                    name: /\b20(th)? March 2099/,
                }),
            ),
        );
        await user.click(screen.getByLabelText("Reason for Extension"));
        await user.click(
            await screen.findByRole("option", { name: "Service credit" }),
        );
        tenant.renewalDate = "2099-04-10";
        await press(user, "Extend Renewal");

        expect(
            await screen.findByText(/^The renewal date changed after/),
        ).toBeVisible();
        expect(screen.getByLabelText("Current Renewal Date")).toHaveValue(
            "10 Apr 2099",
        );
        expect(screen.getByLabelText(/New Renewal Date/)).toHaveTextContent(
            "Select new renewal date",
        );
        expect(sent).toEqual([]);
    });
});

describe("Record Payment", () => {
    const record = (user: UserEvent) => press(user, "Record Payment");
    const payments = () =>
        sent.filter(({ path }) => path === "renewal/payment");
    const dialog = () => within(screen.getByRole("dialog"));
    const box = () =>
        screen.findByRole("checkbox", {
            name: "I checked Subscription History",
        });
    /** Loses the answer, after the payment was `recorded` or was not. */
    const loseAnswer = (recorded: boolean) =>
        server.use(
            http.post(`${TENANTS_URL}/:id/renewal/payment`, () => {
                if (recorded)
                    Object.assign(tenantNow(1005).tenant, {
                        renewalDate: "2027-02-28",
                        lastPaymentOn: "2027-01-01",
                    });
                return HttpResponse.error();
            }),
        );

    it("records today's payment and says when it renews", async () => {
        const user = await open("Record payment");
        expect(
            dialog().getByText(/moves the renewal date on by one month\./),
        ).toBeVisible();
        await user.type(screen.getByLabelText("Note (optional)"), " TRF 12 ");
        await record(user);

        await toast("Payment recorded successfully");
        expect(success.mock.calls[0][1]).toContain("28 Feb 2027");
        expect(payments().map(({ body }) => body)).toEqual([
            { paidOn: toIsoDate(new Date()), note: "TRF 12" },
        ]);
    });

    it("says it may be recorded when the answer is lost after it was", async () => {
        loseAnswer(true);
        const user = await open("Record payment");
        await record(user);

        expect(
            await screen.findByText("This payment may already be recorded."),
        ).toBeVisible();
        expect(dialog().getByText("28 Feb 2027")).toBeVisible();
        expect(payments()).toHaveLength(1);
        expect(success).not.toHaveBeenCalled();
    });

    it("stays blocked until the tick, also after opening it again", async () => {
        loseAnswer(false);
        const user = await open("Record payment");
        await record(user);
        expect(
            await screen.findByText(/^We could not confirm this payment\./),
        ).toBeVisible();

        await press(user, "Cancel");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await reopen(user, "Record payment");
        expect(screen.getByText(/^We could not confirm this/)).toBeVisible();
        await record(user);
        expect(payments()).toHaveLength(1);

        server.resetHandlers();
        await user.click(await box());
        await record(user);
        await toast("Payment recorded successfully");
        expect(payments()).toHaveLength(2);

        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await reopen(user, "Record payment");
        expect(screen.queryByRole("checkbox")).toBeNull();
    });

    it("says so when it cannot check after a lost answer", async () => {
        const user = await open("Record payment");
        server.use(
            http.post(`${TENANTS_URL}/:id/renewal/payment`, () => {
                server.use(
                    http.get(`${TENANTS_URL}/:id`, () => HttpResponse.error()),
                );
                return new HttpResponse(null, { status: 503 });
            }),
        );
        await record(user);
        expect(
            await screen.findByText(/^We could not check whether this payment/),
        ).toBeVisible();
        expect(await box()).not.toBeChecked();
    });

    it("sends nothing when someone else recorded it first", async () => {
        const user = await open("Record payment");
        Object.assign(tenantNow(1005).tenant, {
            renewalDate: "2027-02-28",
            lastPaymentOn: "2027-01-01",
        });
        window.dispatchEvent(new Event("focus"));
        expect(dialog().getByText("28 Jan 2027")).toBeVisible();
        await record(user);

        expect(
            await screen.findByText(/^This payment may already be recorded\./),
        ).toBeVisible();
        expect(dialog().getByText("28 Feb 2027")).toBeVisible();
        expect(payments()).toEqual([]);
    });

    it("sends nothing when the check fails, or the tenant ended", async () => {
        const user = await open("Record payment");
        server.use(
            http.get(`${TENANTS_URL}/:id`, () => HttpResponse.error(), {
                once: true,
            }),
        );
        await record(user);
        expect(
            await screen.findByText(/^We could not check this tenant/),
        ).toBeVisible();

        tenantNow(1005).tenant.status = "DEACTIVATED";
        await record(user);
        expect(
            await screen.findByText(/^This tenant was deactivated/),
        ).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Record Payment" }),
        ).toBeNull();
        expect(payments()).toEqual([]);
    });

    it("keeps the dialog on a refusal, with nothing to confirm", async () => {
        server.use(
            http.post(`${TENANTS_URL}/:id/renewal/payment`, () =>
                HttpResponse.json(
                    { error: "NOPE", message: "Not billable." },
                    { status: 409 },
                ),
            ),
        );
        const user = await open("Record payment");
        await record(user);
        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Payment not recorded",
                "Not billable.",
            ),
        );
        expect(failure).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("checkbox")).toBeNull();
    });

    it("makes no promise without a renewal date", async () => {
        tenantNow(1005).tenant.renewalDate = null;
        await open("Record payment");
        expect(dialog().getByText("No renewal date is set.")).toBeVisible();
    });
});

describe("Subscription Configuration: more changes", () => {
    const save = (user: UserEvent) => press(user, "Save Configuration");

    it("closes after Reload once the tenant was deactivated", async () => {
        const user = await open("Subscription configuration");
        await limitTo(user, "1800");
        tenantNow(1005).tenant.status = "DEACTIVATED";
        await save(user);
        await ask("Someone else changed this record");
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).toBeNull();
        await press(user, "Reload");

        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
        expect(sent).toEqual([]);
    });

    it("asks before switching a feature off, and names it", async () => {
        const user = await open("Subscription configuration");
        await user.click(screen.getByRole("switch", { name: "eMAR" }));
        await save(user);
        const dialog = within(await ask("Take this away from the tenant?"));
        expect(
            dialog.getAllByRole("listitem").map(item => item.textContent),
        ).toEqual(["eMAR"]);
        await press(user, "Save changes");
        await toast("Subscription configuration saved");
        expect(sent[0].body).toMatchObject({ disabledFeatures: ["EMAR"] });
    });

    it("saves a higher limit without asking", async () => {
        const user = await open("Subscription configuration");
        await limitTo(user, "1800");
        await save(user);
        await toast("Subscription configuration saved");
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(sent).toHaveLength(1);
    });

    it.each(["0", "1.5", "-3", "many"])(
        "refuses %s as a limit",
        async typed => {
            const user = await open("Subscription configuration");
            await limitTo(user, typed);
            await save(user);
            await waitFor(() => expect(patients()).toBeInvalid());
            expect(patients()).toHaveAccessibleDescription(
                /Enter a whole number, 1 or more/,
            );
            expect(sent).toEqual([]);
        },
    );

    it("still offers the tenant's own plan once it is archived", async () => {
        Object.assign(tenantNow(1005).tenant, {
            planCode: "LEGACY",
            planName: "Legacy Domiciliary",
        });
        await open("Subscription configuration");
        expect(
            await screen.findByRole("radio", { name: /Legacy/ }),
        ).toBeChecked();
        expect(screen.getAllByRole("radio")).toHaveLength(4);
    });

    it("will not change a plan that is not in the list of plans", async () => {
        Object.assign(tenantNow(1005).tenant, {
            planCode: "BESPOKE",
            planName: "Bespoke",
        });
        await open("Subscription configuration");
        expect(
            await screen.findByText(/^This plan is not in the list of plans/),
        ).toBeVisible();
        expect(screen.queryByRole("radio")).toBeNull();
    });
});

describe("Extend Renewal: the check before sending", () => {
    /** Opens it on 10 March 2099, with 20 March and a reason chosen. */
    async function choose() {
        tenantNow(1005).tenant.renewalDate = "2099-03-10";
        const user = await open("Extend renewal");
        await user.click(screen.getByLabelText("New Renewal Date"));
        await user.click(
            await screen.findByRole("button", { name: /\b20(th)? March 2099/ }),
        );
        await user.click(screen.getByLabelText("Reason for Extension"));
        await user.click(
            await screen.findByRole("option", { name: "Service credit" }),
        );
        return user;
    }
    const extend = (user: UserEvent) => press(user, "Extend Renewal");
    const expectChoicesKept = () => {
        expect(screen.getByLabelText(/New Renewal Date/)).toHaveTextContent(
            "20 Mar 2099",
        );
        expect(screen.getByLabelText(/Reason for/)).toHaveTextContent(
            "Service credit",
        );
    };

    it("sends a date that is still later only when pressed again", async () => {
        const user = await choose();
        tenantNow(1005).tenant.renewalDate = "2099-03-15";
        await extend(user);
        expect(
            await screen.findByText(/^The renewal date changed after/),
        ).toBeVisible();
        expect(screen.getByLabelText("Current Renewal Date")).toHaveValue(
            "15 Mar 2099",
        );
        expect(sent).toEqual([]);
        expectChoicesKept();

        await extend(user);
        await toast("Renewal extended successfully");
        expect(sent).toEqual([
            {
                path: "renewal/extend",
                body: { renewalDate: "2099-03-20", reason: "Service credit" },
            },
        ]);
    });

    it("sends nothing when the date cannot be read, and can try again", async () => {
        const user = await choose();
        server.use(
            http.get(`${TENANTS_URL}/:id`, () => HttpResponse.error(), {
                once: true,
            }),
        );
        await extend(user);
        expect(
            await screen.findByText(/^We could not check the renewal date/),
        ).toBeVisible();
        expect(sent).toEqual([]);
        expectChoicesKept();

        await extend(user);
        await toast("Renewal extended successfully");
        expect(sent).toHaveLength(1);
    });

    it.each([
        ["deactivated", { status: "DEACTIVATED" }, /^This tenant was deact/],
        ["left with no date", { renewalDate: null }, /^This tenant no longer/],
    ])("cannot go on once the tenant was %s", async (_, change, text) => {
        const user = await choose();
        Object.assign(tenantNow(1005).tenant, change);
        await extend(user);
        expect(await screen.findByText(text)).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Extend Renewal" }),
        ).toBeNull();
        expect(sent).toEqual([]);
    });

    // The form no longer clears itself, so each opening must start empty.
    it.each(["Cancel", "Extend Renewal"])(
        "starts empty when opened again after %s",
        async button => {
            const user = await choose();
            await press(user, button);
            await waitFor(() =>
                expect(screen.queryByRole("dialog")).toBeNull(),
            );
            expect(sent).toHaveLength(button === "Cancel" ? 0 : 1);

            await reopen(user, "Extend renewal");
            expect(screen.getByLabelText(/New Renewal Date/)).toHaveTextContent(
                "Select new renewal date",
            );
            expect(screen.getByLabelText(/Reason for/)).toHaveTextContent(
                "Select a reason",
            );
        },
    );

    it("keeps the choices when the server refuses", async () => {
        const user = await choose();
        server.use(
            http.post(`${TENANTS_URL}/:id/renewal/extend`, () =>
                HttpResponse.json(
                    { error: "NOPE", message: "Not today." },
                    { status: 409 },
                ),
            ),
        );
        await extend(user);
        await waitFor(() => expect(failure).toHaveBeenCalledWith("Not today."));
        expect(success).not.toHaveBeenCalled();
        expectChoicesKept();
    });
});

describe("Record Payment: sending once", () => {
    const record = (user: UserEvent) => press(user, "Record Payment");

    it("treats an ended session as refused, not as a lost answer", async () => {
        const info = vi.spyOn(notify, "info");
        const refused = () => new HttpResponse(null, { status: 401 });
        const user = await open("Record payment");
        server.use(
            http.post(`${TENANTS_URL}/:id/renewal/payment`, refused),
            http.post("*/api/v1/admin/auth/refresh", refused),
        );
        await record(user);

        await waitFor(() =>
            expect(info).toHaveBeenCalledWith(
                "Your session has ended. Please sign in again.",
            ),
        );
        await waitFor(() =>
            expect(
                screen.getByRole("button", { name: "Cancel" }),
            ).toBeEnabled(),
        );
        expect(sent).toHaveLength(1);
        expect(success).not.toHaveBeenCalled();
        expect(failure).not.toHaveBeenCalled();
        expect(screen.queryByText(/could not confirm/)).toBeNull();
        expect(screen.queryByRole("checkbox")).toBeNull();
        info.mockRestore();
    });

    it("sends one payment for a double click", async () => {
        const user = await open("Record payment");
        await user.dblClick(
            screen.getByRole("button", { name: "Record Payment" }),
        );
        await toast("Payment recorded successfully");
        expect(sent).toHaveLength(1);
    });

    it("sends it on a second press, after showing the other payment", async () => {
        const user = await open("Record payment");
        Object.assign(tenantNow(1005).tenant, {
            renewalDate: "2027-02-28",
            lastPaymentOn: "2027-01-01",
        });
        await record(user);
        await screen.findByText(/^This payment may already be recorded\./);
        expect(sent).toEqual([]);

        await record(user);
        await toast("Payment recorded successfully");
        expect(sent).toHaveLength(1);
        expect(tenantNow(1005).tenant.renewalDate).toBe("2027-03-28");
    });

    it("says a yearly tenant moves on by a year", async () => {
        tenantNow(1005).tenant.billingCycle = "ANNUAL";
        await open("Record payment");
        expect(
            screen.getByText(/moves the renewal date on by one year\./),
        ).toBeVisible();
    });

    it("cannot record before the details load, and retries them", async () => {
        const user = await renderTenants(<TenantDetailScreen tenantId={ID} />);
        await screen.findByRole("button", { name: "More actions" });
        server.use(
            http.get(
                `${TENANTS_URL}/:id`,
                () =>
                    HttpResponse.json(
                        { error: "NOPE", message: "Not today." },
                        { status: 409 },
                    ),
                { once: true },
            ),
        );
        await reopen(user, "Record payment");
        expect(
            await screen.findByText("We could not load the renewal details"),
        ).toBeVisible();
        expect(
            screen.getByRole("button", { name: "Record Payment" }),
        ).toHaveAccessibleDescription("Wait for the renewal details first");

        await user.click(screen.getByRole("button", { name: /again|retry/i }));
        expect(await screen.findByLabelText("Payment Date")).toBeVisible();
        expect(sent).toEqual([]);
    });
});

// From the review of 2027-01-01
describe("Subscription Configuration: old data", () => {
    const PLANS_URL = "*/api/v1/admin/sys/plans";

    it("opens on a change made before it, and does not ask about it", async () => {
        const user = await renderTenants(<TenantDetailScreen tenantId={ID} />);
        await screen.findByRole("button", { name: "More actions" });
        // The page holds the old limit before it changes.
        await waitFor(() =>
            expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
        );
        tenantNow(1005).subscription.maxPatients = 1700;
        let answer = () => {};
        const answered = new Promise<void>(resolve => (answer = resolve));
        server.use(
            // Returns nothing, so the usual handler answers after the wait.
            http.get(`${TENANTS_URL}/:id/subscription`, () => answered),
        );
        await press(user, "More actions");
        await user.click(
            await screen.findByRole("menuitem", {
                name: "Subscription configuration",
            }),
        );
        await screen.findByRole("dialog");

        // The old limit must not show, or typing could start from it.
        const limit = { name: "Maximum Active Patients" };
        expect(screen.queryByRole("textbox", limit)).toBeNull();
        answer();
        expect(await screen.findByRole("textbox", limit)).toHaveValue("1700");
        await limitTo(user, "1800");
        await press(user, "Save Configuration");
        await toast("Subscription configuration saved");
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("works out the losses from the plans as they are now", async () => {
        const user = await open("Subscription configuration");
        await user.clear(patients());
        server.use(
            http.get(PLANS_URL, () =>
                HttpResponse.json(
                    PLANS_STUB.map(plan =>
                        plan.code === "ENTERPRISE"
                            ? { ...plan, maxPatients: 900 }
                            : plan,
                    ),
                ),
            ),
        );
        await press(user, "Save Configuration");
        const dialog = within(await ask("Take this away from the tenant?"));
        expect(
            dialog.getByText(/900 patients, and 1,240 are active now/),
        ).toBeVisible();
        expect(sent).toEqual([]);
    });

    it("saves nothing when the plans cannot be read again", async () => {
        const user = await open("Subscription configuration");
        await limitTo(user, "1800");
        server.use(http.get(PLANS_URL, () => HttpResponse.error()));
        await press(user, "Save Configuration");
        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).toEqual([]);
    });
});

describe("Record Payment: what is remembered", () => {
    const PAYMENT_URL = `${TENANTS_URL}/:id/renewal/payment`;
    const record = (user: UserEvent) => press(user, "Record Payment");
    const tick = () =>
        screen.queryByRole("checkbox", {
            name: "I checked Subscription History",
        });

    it("warns when the page was left before the answer came", async () => {
        let answer = () => {};
        const answered = new Promise<void>(resolve => (answer = resolve));
        server.use(
            http.post(PAYMENT_URL, async () => {
                await answered;
                return HttpResponse.json(
                    { error: "NOPE", message: "Not billable." },
                    { status: 409 },
                );
            }),
        );
        const user = await renderTenants(
            <Pages
                pages={{
                    record: <TenantDetailScreen tenantId={ID} />,
                    other: <p>Another page</p>,
                }}
            />,
        );
        await reopen(user, "Record payment");
        await record(user);
        await waitFor(() => expect(sent).toHaveLength(1));
        // Nothing to warn about yet on the page that is still waiting.
        expect(tick()).toBeNull();

        await goTo("other");
        await goTo("record");
        await reopen(user, "Record payment");
        expect(
            screen.getByText(/^We could not confirm this payment\./),
        ).toBeVisible();
        await record(user);
        expect(sent).toHaveLength(1);

        // Refused after all, so there is nothing left to check.
        answer();
        await waitFor(() => expect(tick()).toBeNull());
    });

    it("shows the payment in the history it asks to check", async () => {
        const user = await renderTenants(<TenantDetailScreen tenantId={ID} />, {
            search: "?tab=renewal",
        });
        await reopen(user, "Record payment");
        server.use(
            http.post(PAYMENT_URL, () => {
                const now = tenantNow(1005);
                now.tenant.renewalDate = "2027-02-28";
                now.subscription.events = [
                    {
                        id: "paid",
                        at: "2027-01-01T09:00:00Z",
                        event: "Payment Recorded",
                        description: null,
                        initiatedBy: null,
                    },
                    ...now.subscription.events,
                ];
                server.use(
                    http.get(`${TENANTS_URL}/:id`, () => HttpResponse.error()),
                    http.get(`${TENANTS_URL}/:id/subscription`, () =>
                        HttpResponse.error(),
                    ),
                );
                return HttpResponse.error();
            }),
        );
        await record(user);
        await screen.findByText(/^We could not check whether this payment/);
        expect(screen.queryByText("Payment Recorded")).toBeNull();

        server.resetHandlers();
        await press(user, "Cancel");
        expect(await screen.findByText("Payment Recorded")).toBeVisible();
    });

    it("still asks about a lost payment after a later one is refused", async () => {
        const user = await open("Record payment");
        server.use(
            http.post(PAYMENT_URL, () => HttpResponse.error(), { once: true }),
        );
        await record(user);
        await screen.findByText(/^We could not confirm this payment\./);
        server.use(
            http.post(PAYMENT_URL, () =>
                HttpResponse.json(
                    { error: "NOPE", message: "Not billable." },
                    { status: 409 },
                ),
            ),
        );
        await user.click(await screen.findByRole("checkbox"));
        await record(user);
        await waitFor(() => expect(failure).toHaveBeenCalledTimes(1));

        await press(user, "Cancel");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await reopen(user, "Record payment");
        expect(tick()).not.toBeChecked();
    });
});
