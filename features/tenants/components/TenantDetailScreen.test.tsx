import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { notFoundPage } from "@/features/patients/components/patients.test-utils";
import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";

import { renderTenants, tenantNow, TENANTS_URL } from "./tenants.test-utils";
import { TenantDetailScreen } from "./TenantDetailScreen";

// covers: spec 0029, Figma 4604:118085 (overview), 4604:118447 (no activity),
// 4604:118207 (subscription), 4604:118320 (renewal), the menu, the sheet and
// the extend, suspend and deactivate dialogs

const ACTIVE = "stub-Ten-1005";
const SUSPENDED = "stub-Ten-1003";
const DEACTIVATED = "stub-Ten-1002";

async function renderScreen(
    id: string,
    { tab = "overview", readOnly = false } = {},
) {
    const user = await renderTenants(<TenantDetailScreen tenantId={id} />, {
        search: `?tab=${tab}`,
        permissions: readOnly ? ["TENANT_MANAGEMENT.read"] : undefined,
    });
    await screen.findByRole("heading", { level: 1 });
    await waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );
    return user;
}

const value = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const region = (name: string) => within(screen.getByRole("region", { name }));
const title = () => screen.getByRole("heading", { level: 1 });

async function choose(user: UserEvent, item: string) {
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(await screen.findByRole("menuitem", { name: item }));
    return screen.findByRole("dialog");
}
async function pick(user: UserEvent, label: string, option: string) {
    await user.click(screen.getByLabelText(label));
    await user.click(await screen.findByRole("option", { name: option }));
}

/** Picks a day in the month the calendar opens on. */
async function pickDay(user: UserEvent, label: string, day: RegExp) {
    await user.click(screen.getByLabelText(label));
    await user.click(await screen.findByRole("button", { name: day }));
}

/** Changes the active tenant. Its dates are far off, so the real day never matters. */
function changeActive(dates: { startDate?: string; renewalDate?: string }) {
    Object.assign(tenantNow(1005).tenant, dates);
}

const success = vi.spyOn(notify, "success");
const failure = vi.spyOn(notify, "error");
const toast = (heading: string) =>
    waitFor(() =>
        expect(success).toHaveBeenCalledWith(heading, expect.any(String)),
    );

beforeEach(() => {
    success.mockClear();
    failure.mockClear();
});

describe("the tabs", () => {
    it("shows the record and its use against the limits", async () => {
        await renderScreen(ACTIVE);

        expect(title()).toHaveTextContent("Lagos HomeCare Specialists");
        expect(value("Email address")).toHaveTextContent(
            "amina@lagoshomecare.ng",
        );
        expect(value("Active patients")).toHaveTextContent("1,240");
        expect(
            screen.getByText("260 slots remaining on Enterprise"),
        ).toBeVisible();
        expect(screen.getByText("120 carer seats available")).toBeVisible();
        expect(screen.getByText("+4.2%")).toBeVisible();
    });

    it("says so when there are no visits yet", async () => {
        await renderScreen(SUSPENDED);

        expect(screen.getByText("No daily visits recorded yet")).toBeVisible();
        expect(value("Reason")).toHaveTextContent(
            "Outstanding Subscription Payment",
        );
    });

    it("shows a fall in visits since yesterday", async () => {
        await renderScreen("stub-Ten-1004");

        expect(value("Visits today")).toHaveTextContent("82");
        expect(screen.getByText("−8.9%")).toBeVisible();
    });

    it("shows which features the plan and the tenant have", async () => {
        await renderScreen(SUSPENDED, { tab: "subscription" });

        const row = (name: string) => screen.getByRole("row", { name });
        expect(row("eMAR Included On")).toBeInTheDocument();
        expect(row("Advanced Reporting Not included Off")).toBeInTheDocument();
        expect(value("Visit duration cap")).toHaveTextContent("4 hrs");
        expect(value("Maximum active patient count")).toHaveTextContent("250");
    });

    it("shows the renewal, its payment and every event", async () => {
        await renderScreen(ACTIVE, { tab: "renewal" });

        expect(value("Payment status")).toHaveTextContent("Paid");
        expect(value("Renewal method")).toHaveTextContent("Auto-renew");
        const events = region("Subscription History").getAllByRole("row");
        expect(events).toHaveLength(6);
        expect(events[1]).toHaveTextContent("Subscription Renewed");
        // The contract has neither of these, so they are not made up.
        expect(screen.queryByText("Expiry notifications")).toBeNull();
        expect(
            screen.queryByRole("columnheader", { name: "Status" }),
        ).toBeNull();
    });
});

describe("the renewal events", () => {
    it("pages after five", async () => {
        const { subscription } = tenantNow(1005);
        const [first] = subscription.events;
        subscription.events = Array.from({ length: 6 }, (_, n) => ({
            ...first,
            id: `event-${n + 1}`,
            event: `Event ${n + 1}`,
        }));
        const user = await renderScreen(ACTIVE, { tab: "renewal" });
        const events = region("Subscription History");

        expect(events.getByText("Page 1 of 2")).toBeVisible();
        expect(events.getByText("Event 5")).toBeVisible();
        expect(events.queryByText("Event 6")).toBeNull();

        await user.click(events.getByRole("button", { name: "Next" }));
        expect(events.getByText("Page 2 of 2")).toBeVisible();
        expect(events.getByText("Event 6")).toBeVisible();
        expect(events.queryByText("Event 5")).toBeNull();
    });
});

describe("the actions", () => {
    it("suspends with a reason, then offers to reactivate", async () => {
        const user = await renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Suspend tenant"));
        const confirm = () =>
            dialog.getByRole("button", { name: "Suspend Tenant" });
        expect(confirm()).toHaveAttribute("aria-disabled", "true");

        await pick(user, "Reason for Suspension", "Policy Violation");
        await user.type(dialog.getByLabelText("Additional Details"), "Fraud");
        await user.click(confirm());

        await toast("Tenant suspended successfully");
        await waitFor(() => expect(title()).toHaveFocus());
        expect(value("Reason")).toHaveTextContent("Policy Violation");
        expect(value("Additional details")).toHaveTextContent("Fraud");

        await user.click(screen.getByRole("button", { name: "More actions" }));
        expect(
            screen.queryByRole("menuitem", { name: "Suspend tenant" }),
        ).toBeNull();
        await user.click(
            await screen.findByRole("menuitem", { name: "Reactivate tenant" }),
        );
        await user.click(
            await screen.findByRole("button", { name: "Reactivate tenant" }),
        );
        await toast("Tenant reactivated successfully");
        expect(value("Provision status")).toHaveTextContent("Active");
    });

    it("deactivates for good, which leaves no menu", async () => {
        const user = await renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Deactivate tenant"));
        await pick(user, "Deactivation Type", "Voluntary");
        await pick(user, "Reason for Deactivation", "Non-payment");
        const confirm = () =>
            dialog.getByRole("button", { name: "Deactivate Tenant" });
        expect(confirm()).toHaveAccessibleDescription(
            "Type the tenant’s name first",
        );
        const typed = dialog.getByLabelText(/^Type “Lagos HomeCare/);
        await user.type(typed, "Lagos HomeCare");
        expect(confirm()).toHaveAttribute("aria-disabled", "true");
        await user.clear(typed);
        await user.type(typed, " lagos  homecare specialists ");
        await user.click(confirm());

        await toast("Tenant deactivated successfully");
        expect(value("Provision status")).toHaveTextContent("Deactivated");
        expect(
            screen.queryByRole("link", { name: "Edit Tenant Record" }),
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });

    it("saves limits and features", async () => {
        const user = await renderScreen(ACTIVE, { tab: "subscription" });
        const sheet = within(await choose(user, "Subscription configuration"));
        const save = () =>
            sheet.getByRole("button", { name: "Save Configuration" });
        expect(save()).toHaveAttribute("aria-disabled", "true");

        const patients = sheet.getByLabelText("Maximum Active Patients");
        await user.clear(patients);
        await user.type(patients, "1800");
        await user.click(sheet.getByRole("switch", { name: "eMAR" }));
        await user.click(save());
        await user.click(
            await screen.findByRole("button", { name: "Save changes" }),
        );

        await toast("Subscription configuration saved");
        expect(value("Maximum active patient count")).toHaveTextContent(
            "1,800",
        );
        expect(
            screen.getByRole("row", { name: "eMAR Included Off" }),
        ).toBeInTheDocument();
        // What is not on the form is sent back as it was.
        expect(tenantNow(1005)).toMatchObject({
            tenant: { planCode: "ENTERPRISE", billingCycle: "MONTHLY" },
            subscription: { visitHoursCap: 8, maxCarers: 600 },
        });
    });

    it("blocks the switch of a feature the plan does not include", async () => {
        const user = await renderScreen(SUSPENDED);
        const sheet = within(await choose(user, "Subscription configuration"));
        const reporting = sheet.getByRole("switch", {
            name: "Advanced Reporting",
        });

        await user.click(reporting);
        expect(reporting).not.toBeChecked();
        expect(reporting).toHaveAccessibleDescription(
            "Not included in this plan",
        );
    });

    it("will not extend a renewal without a new date", async () => {
        const user = await renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Extend renewal"));
        await pick(user, "Reason for Extension", "Service credit");

        expect(dialog.getByLabelText("Current Renewal Date")).toHaveValue(
            "28 Jan 2027",
        );
        expect(
            dialog.getByRole("button", { name: "Extend Renewal" }),
        ).toHaveAccessibleDescription("Choose the new renewal date first");
    });
});

describe("when the API refuses or fails", () => {
    const refuse = (message: string) =>
        HttpResponse.json({ error: "REFUSED", message }, { status: 409 });

    it("toasts once, and keeps the dialog and its answers", async () => {
        server.use(
            http.post(`${TENANTS_URL}/:id/suspend`, () =>
                refuse("This tenant is being billed."),
            ),
        );
        const user = await renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Suspend tenant"));
        await pick(user, "Reason for Suspension", "Policy Violation");
        await user.click(
            dialog.getByRole("button", { name: "Suspend Tenant" }),
        );

        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "This tenant is being billed.",
            ),
        );
        expect(failure).toHaveBeenCalledTimes(1);
        expect(success).not.toHaveBeenCalled();
        expect(
            dialog.getByLabelText("Reason for Suspension"),
        ).toHaveTextContent("Policy Violation");
        expect(tenantNow(1005).tenant.status).toBe("ACTIVE");
    });

    it("still shows the record when the subscription does not load", async () => {
        server.use(
            http.get(`${TENANTS_URL}/:id/subscription`, () =>
                refuse("No subscription today."),
            ),
        );
        const user = await renderScreen(ACTIVE);
        expect(value("Tenant ID")).toHaveTextContent("Ten-1005");

        // The sheet says so, and opens on the form once a retry works.
        const sheet = within(await choose(user, "Subscription configuration"));
        expect(await sheet.findByText("No subscription today.")).toBeVisible();
        expect(
            sheet.getByRole("button", { name: "Save Configuration" }),
        ).toHaveAccessibleDescription("Wait for the subscription first");
        server.resetHandlers();
        await user.click(sheet.getByRole("button", { name: /again|retry/i }));
        expect(
            await screen.findByLabelText("Maximum Active Patients"),
        ).toHaveValue("1500");
    });
});

describe("subscription limits", () => {
    it("leaves a blank limit to the plan", async () => {
        const bodies: unknown[] = [];
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "PUT")
                bodies.push(await request.clone().json());
        });
        const user = await renderScreen(ACTIVE, { tab: "subscription" });
        const sheet = within(await choose(user, "Subscription configuration"));
        await user.clear(sheet.getByLabelText("Maximum Active Patients"));
        await user.click(
            sheet.getByRole("button", { name: "Save Configuration" }),
        );

        await toast("Subscription configuration saved");
        server.events.removeAllListeners();
        expect(bodies).toHaveLength(1);
        expect(bodies[0]).not.toHaveProperty("maxPatients");
        expect(value("Maximum active patient count")).toHaveTextContent(
            "2,000",
        );
    });

    it("reads a limit the API leaves out as no limit", async () => {
        Object.assign(tenantNow(1005).subscription, { maxPatients: undefined });
        await renderScreen(ACTIVE, { tab: "subscription" });
        expect(value("Maximum active patient count")).toHaveTextContent(
            "No limit",
        );
    });
});

describe("subscription dates", () => {
    it("extends a renewal to a later day and records it", async () => {
        changeActive({ renewalDate: "2099-03-10" });
        const user = await renderScreen(ACTIVE, { tab: "renewal" });
        const dialog = within(await choose(user, "Extend renewal"));

        await user.click(dialog.getByLabelText("New Renewal Date"));
        // The current day cannot be picked, the next one can.
        expect(
            await screen.findByRole("button", { name: /\b10(th)? March 2099/ }),
        ).toBeDisabled();
        expect(
            screen.getByRole("button", { name: /\b11(th)? March 2099/ }),
        ).toBeEnabled();
        await user.click(
            screen.getByRole("button", { name: /\b20(th)? March 2099/ }),
        );
        await pick(user, "Reason for Extension", "Service credit");
        await user.click(
            dialog.getByRole("button", { name: "Extend Renewal" }),
        );

        await toast("Renewal extended successfully");
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(value("Next payment date")).toHaveTextContent("20 Mar 2099");
        const newest = region("Subscription History").getAllByRole("row")[1];
        expect(newest).toHaveTextContent("Subscription Extended");
        expect(newest).toHaveTextContent(
            "Renewal date extended to 20 Mar 2099.",
        );
    });

    it("refuses a renewal on or before the start, then saves a later one", async () => {
        changeActive({ startDate: "2099-03-05", renewalDate: "2099-03-20" });
        const user = await renderScreen(ACTIVE, { tab: "subscription" });
        const sheet = within(await choose(user, "Subscription configuration"));
        const save = () =>
            sheet.getByRole("button", { name: "Save Configuration" });

        await pickDay(user, "Renewal Date", /\b5(th)? March 2099/);
        await user.click(save());
        expect(
            await sheet.findByText("Choose a date after the start date"),
        ).toBeVisible();
        expect(success).not.toHaveBeenCalled();

        await pickDay(user, "Start Date", /\b9(th)? March 2099/);
        await pickDay(user, "Renewal Date", /\b25(th)? March 2099/);
        await user.click(save());

        await toast("Subscription configuration saved");
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(value("Start date")).toHaveTextContent("9 Mar 2099");
        expect(value("Renewal date")).toHaveTextContent("25 Mar 2099");
    });
});

describe("who sees what", () => {
    it("shows a reader the record and none of the actions", async () => {
        await renderScreen(ACTIVE, { readOnly: true });

        expect(value("Tenant ID")).toHaveTextContent("Ten-1005");
        expect(
            screen.queryByRole("link", { name: "Edit Tenant Record" }),
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });

    it("shows a deactivated tenant with no Edit and no menu", async () => {
        await renderScreen(DEACTIVATED);

        expect(
            screen.queryByRole("link", { name: "Edit Tenant Record" }),
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });

    it("shows not found for a tenant that does not exist", async () => {
        await renderTenants(<TenantDetailScreen tenantId="nope" />);
        expect(await notFoundPage()).toBeVisible();
    });
});

// covers: spec 0029 AC-3, AC-7, AC-8, AC-18
describe("the menu and the tabs, by tenant", () => {
    const items = async (user: UserEvent) => {
        await user.click(screen.getByRole("button", { name: "More actions" }));
        return (await screen.findAllByRole("menuitem")).map(
            item => item.textContent,
        );
    };

    it("keeps every action for a suspended tenant", async () => {
        const user = await renderScreen(SUSPENDED);
        expect(
            screen.getByRole("link", { name: "Edit Tenant Record" }),
        ).toHaveAttribute("href", `/tenants/edit/${SUSPENDED}`);
        expect(await items(user)).toEqual([
            "Subscription configuration",
            "Extend renewal",
            "Record payment",
            "Reactivate tenant",
            "Deactivate tenant",
        ]);
    });

    it("leaves Extend renewal out with no renewal date", async () => {
        tenantNow(1005).tenant.renewalDate = null;
        const user = await renderScreen(ACTIVE);
        expect(await items(user)).toEqual([
            "Subscription configuration",
            "Record payment",
            "Suspend tenant",
            "Deactivate tenant",
        ]);
    });

    it("keeps the open tab in the URL", async () => {
        const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
        const user = await renderTenants(
            <TenantDetailScreen tenantId={ACTIVE} />,
            { onUrlUpdate },
        );
        await user.click(
            await screen.findByRole("tab", { name: "Renewal Details" }),
        );
        expect(
            await screen.findByRole("region", { name: "Subscription History" }),
        ).toBeVisible();
        expect(onUrlUpdate.mock.lastCall?.[0].queryString).toContain(
            "tab=renewal",
        );
    });
});

describe("ending access", () => {
    it("sends the type, reason and details, and never the typed name", async () => {
        const bodies: unknown[] = [];
        server.use(
            http.post(`${TENANTS_URL}/:id/deactivate`, async ({ request }) => {
                bodies.push(await request.json());
                return HttpResponse.json(
                    { error: "NOPE", message: "Not today." },
                    { status: 409 },
                );
            }),
        );
        const user = await renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Deactivate tenant"));
        const confirm = () =>
            dialog.getByRole("button", { name: "Deactivate Tenant" });
        expect(confirm()).toHaveAccessibleDescription("Choose a type first");
        await pick(user, "Deactivation Type", "Involuntary");
        expect(confirm()).toHaveAccessibleDescription("Choose a reason first");
        await pick(user, "Reason for Deactivation", "Breach of Terms");
        await user.type(dialog.getByLabelText("Additional Details"), " Fraud ");
        await user.type(
            dialog.getByLabelText(/^Type “Lagos HomeCare/),
            "Lagos HomeCare Specialists",
        );
        await user.click(confirm());

        await waitFor(() => expect(failure).toHaveBeenCalledWith("Not today."));
        expect(bodies).toEqual([
            {
                type: "Involuntary",
                reason: "Breach of Terms",
                details: "Fraud",
            },
        ]);
        expect(tenantNow(1005).tenant.status).toBe("ACTIVE");
    });

    it("forgets the answers on Cancel and changes nothing", async () => {
        const user = await renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Suspend tenant"));
        await pick(user, "Reason for Suspension", "Policy Violation");
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(tenantNow(1005).tenant.status).toBe("ACTIVE");

        await choose(user, "Suspend tenant");
        expect(
            screen.getByLabelText("Reason for Suspension"),
        ).toHaveTextContent("Select a reason");
    });
});
