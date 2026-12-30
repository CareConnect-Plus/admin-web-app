import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { setTenantsStub, TENANTS_STUB } from "@/features/tenants/stubs/tenants";
import type { TenantRecord } from "@/features/tenants/types";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { TenantDetailScreen } from "./TenantDetailScreen";

// covers: spec 0029, Figma 4604:118085 (overview), 4604:118447 (no activity),
// 4604:118207 (subscription), 4604:118320 (renewal), the menu, the sheet and
// the extend, suspend and deactivate dialogs

const notFound = vi.hoisted(() =>
    vi.fn(() => {
        throw new Error("NOT_FOUND");
    }),
);
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    notFound,
}));

const ACTIVE = "stub-Ten-1005";
const SUSPENDED = "stub-Ten-1003";
const DEACTIVATED = "stub-Ten-1002";

function renderScreen(id: string, { tab = "overview", readOnly = false } = {}) {
    const admin = stubAdminUser("platform@careconnect.test");
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login(
            readOnly
                ? { ...admin, permissions: ["TENANT_MANAGEMENT.read"] }
                : admin,
        ),
    );
    render(
        <NuqsTestingAdapter hasMemory searchParams={`?tab=${tab}`}>
            <TestProviders store={store}>
                <TenantDetailScreen tenantId={id} />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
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
function changeActive(
    dates: { startDate?: string; renewalDate?: string },
    events?: TenantRecord["subscription"]["events"],
) {
    setTenantsStub(
        TENANTS_STUB.map(record =>
            record.tenant.id === ACTIVE
                ? {
                      ...record,
                      tenant: { ...record.tenant, ...dates },
                      subscription: {
                          ...record.subscription,
                          events: events ?? record.subscription.events,
                      },
                  }
                : record,
        ),
    );
}

const success = vi.spyOn(notify, "success");
const toast = (heading: string) =>
    waitFor(() =>
        expect(success).toHaveBeenCalledWith(heading, expect.any(String)),
    );

beforeEach(() => {
    setTenantsStub(TENANTS_STUB);
    success.mockClear();
});

describe("the tabs", () => {
    it("shows the record and its use against the limits", () => {
        renderScreen(ACTIVE);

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

    it("says so when there are no visits yet", () => {
        renderScreen(SUSPENDED);

        expect(screen.getByText("No daily visits recorded yet")).toBeVisible();
        expect(value("Reason")).toHaveTextContent(
            "Outstanding Subscription Payment",
        );
    });

    it("shows a fall in visits since yesterday", () => {
        renderScreen("stub-Ten-1004");

        expect(value("Visits today")).toHaveTextContent("82");
        expect(screen.getByText("−8.9%")).toBeVisible();
    });

    it("shows which features the plan and the tenant have", () => {
        renderScreen(SUSPENDED, { tab: "subscription" });

        const row = (name: string) => screen.getByRole("row", { name });
        expect(row("eMAR Included On")).toBeInTheDocument();
        expect(row("Advanced Reporting Not included Off")).toBeInTheDocument();
        expect(value("Visit duration cap")).toHaveTextContent("4 hrs");
        expect(value("Maximum active patient count")).toHaveTextContent("250");
    });

    it("shows the renewal, its payment and its events", () => {
        renderScreen(ACTIVE, { tab: "renewal" });

        expect(value("Payment status")).toHaveTextContent("Paid");
        expect(value("Renewal method")).toHaveTextContent("Auto-renew");
        expect(value("Expiry notifications")).toHaveTextContent(
            "14 days7 days1 day",
        );
        const events = region("Renewal & Expiry Events").getAllByRole("row");
        expect(events).toHaveLength(6);
        expect(events[1]).toHaveTextContent("Subscription Renewed");
        // Configuration changes belong to the Subscription tab.
        expect(screen.queryByText("Enabled IoT Integration")).toBeNull();
    });
});

describe("the renewal events", () => {
    it("pages after five", async () => {
        const [first] = TENANTS_STUB[0].subscription.events;
        changeActive(
            {},
            Array.from({ length: 6 }, (_, n) => ({
                ...first,
                id: `event-${n + 1}`,
                event: `Event ${n + 1}`,
            })),
        );
        const user = renderScreen(ACTIVE, { tab: "renewal" });
        const events = region("Renewal & Expiry Events");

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
        const user = renderScreen(ACTIVE);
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
        const user = renderScreen(ACTIVE);
        const dialog = within(await choose(user, "Deactivate tenant"));
        await pick(user, "Deactivation Type", "Voluntary");
        await pick(user, "Reason for Deactivation", "Non-payment");
        await user.click(
            dialog.getByRole("button", { name: "Deactivate Tenant" }),
        );

        await toast("Tenant deactivated successfully");
        expect(value("Provision status")).toHaveTextContent("Deactivated");
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });

    it("saves limits and features, and logs what changed", async () => {
        const user = renderScreen(ACTIVE, { tab: "subscription" });
        const sheet = within(await choose(user, "Subscription configuration"));
        const save = () =>
            sheet.getByRole("button", { name: "Save Configuration" });
        expect(save()).toHaveAttribute("aria-disabled", "true");

        const patients = sheet.getByLabelText("Maximum Active Patients");
        await user.clear(patients);
        await user.type(patients, "1800");
        await user.click(sheet.getByRole("switch", { name: "eMAR" }));
        await user.click(save());

        await toast("Subscription configuration saved");
        expect(value("Maximum active patient count")).toHaveTextContent(
            "1,800",
        );
        expect(
            screen.getByRole("row", { name: "eMAR Included Off" }),
        ).toBeInTheDocument();
        const log = region("Subscription configuration log")
            .getAllByRole("listitem")
            .map(item => item.textContent);
        expect(log).toHaveLength(3);
        expect(log[0]).toContain("Disabled eMAR");
        expect(log[1]).toContain("Updated subscription limits");
    });

    it("blocks the switch of a feature the plan does not include", async () => {
        const user = renderScreen(SUSPENDED);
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
        const user = renderScreen(ACTIVE);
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

describe("subscription dates", () => {
    it("extends a renewal to a later day and records it", async () => {
        changeActive({ renewalDate: "2099-03-10" });
        const user = renderScreen(ACTIVE, { tab: "renewal" });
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
        const newest = region("Renewal & Expiry Events").getAllByRole("row")[1];
        expect(newest).toHaveTextContent("Subscription Extended");
        expect(newest).toHaveTextContent(
            "Renewal date extended to 20 Mar 2099.",
        );
    });

    it("refuses a renewal on or before the start, then saves a later one", async () => {
        changeActive({ startDate: "2099-03-05", renewalDate: "2099-03-20" });
        const user = renderScreen(ACTIVE, { tab: "subscription" });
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
        expect(
            region("Subscription configuration log").getAllByRole(
                "listitem",
            )[0],
        ).toHaveTextContent("Updated subscription dates");
    });
});

describe("who sees what", () => {
    it("shows a reader the record and none of the actions", () => {
        renderScreen(ACTIVE, { readOnly: true });

        expect(value("Tenant ID")).toHaveTextContent("Ten-1005");
        expect(
            screen.queryByRole("link", { name: "Edit Tenant Record" }),
        ).toBeNull();
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });

    it("keeps Edit but no menu on a deactivated tenant", () => {
        renderScreen(DEACTIVATED);

        expect(
            screen.getByRole("link", { name: "Edit Tenant Record" }),
        ).toHaveAttribute("href", `/tenants/edit/${DEACTIVATED}`);
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).toBeNull();
    });

    it("shows not found for a tenant that does not exist", () => {
        const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderScreen("nope")).toThrow("NOT_FOUND");
        quiet.mockRestore();
    });
});
