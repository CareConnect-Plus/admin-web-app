import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Permission } from "@/features/permissions/types";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";

import { renderTenants, tenantNow, TENANTS_URL } from "./tenants.test-utils";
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
