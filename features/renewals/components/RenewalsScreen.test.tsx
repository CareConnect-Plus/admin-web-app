import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { resolveRouteAccess } from "@/features/permissions/routes";
import type { RenewalRow } from "@/features/renewals/types";
import { buildVisibleNav } from "@/features/shell/nav";
import {
    goTo,
    Pages,
    renderTenants,
    tenantNow,
} from "@/features/tenants/components/tenants.test-utils";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { RenewalsScreen } from "./RenewalsScreen";

// covers: spec 0021, Figma 4604:117408 (filled) and 4604:117341 (empty)

const RENEWALS_URL = "*/api/v1/admin/sys/renewals";

const settled = () =>
    waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );

async function renderScreen(search = "") {
    const user = await renderTenants(<RenewalsScreen />, { search });
    await screen.findByText(/^Page \d+ of/);
    await settled();
    return user;
}

/** Leaves only these tenants in the mock API, changed as given. */
function onlyTenants(changes: Record<number, Partial<RenewalRow>>) {
    getMockStore().tenants = Object.entries(changes).map(([n, change]) => {
        const record = tenantNow(Number(n));
        record.tenant = { ...record.tenant, ...change };
        return record;
    });
}

const table = () =>
    screen.getByRole("table", { name: "Subscription renewals" });
const rowsShown = () => within(table()).getAllByRole("row").slice(1);
const namesShown = () =>
    rowsShown().map(
        row =>
            within(row).getAllByRole("cell")[0].textContent?.split("Ten-")[0],
    );
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const fail = (status: number, message: string) =>
    HttpResponse.json({ error: "OOPS", message }, { status });

/** Coming back to the browser tab asks for both reads again. */
const comeBack = () => window.dispatchEvent(new Event("visibilitychange"));

describe("RenewalsScreen", () => {
    afterEach(() => server.events.removeAllListeners());

    it("shows the API's figures and its rows, soonest renewal first", async () => {
        onlyTenants({
            1001: { renewalDate: null, subscriptionStatus: "GRACE_PERIOD" },
            1002: {
                renewalDate: "2027-03-01",
                subscriptionStatus: "SUSPENDED",
            },
            1003: { renewalDate: "2027-01-05", subscriptionStatus: "EXPIRED" },
            1004: {
                renewalDate: "2027-02-01",
                subscriptionStatus: "EXPIRING_SOON",
            },
            1005: { renewalDate: "2027-04-01", subscriptionStatus: "ACTIVE" },
        });
        await renderScreen();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Subscription Renewal & Expiry Management",
            }),
        ).toBeVisible();
        expect(figure("Active subscriptions")).toHaveTextContent("1");
        expect(figure("Expiring soon")).toHaveTextContent("1");
        expect(figure("In grace period")).toHaveTextContent("1");
        expect(figure("Expired / Suspended")).toHaveTextContent("2");
        expect(namesShown()).toEqual([
            "HavenCare Services",
            "Abuja Nursing Group",
            "Bright Care",
            "Lagos HomeCare Specialists",
            "Grace Specialist Care",
        ]);
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
        // No detail page exists, so rows open nothing.
        expect(within(table()).queryByRole("link")).toBeNull();
    });

    it.each([
        ["Active", "ACTIVE"],
        ["Pending", "PENDING"],
        ["Overdue", "OVERDUE"],
        ["Expiring soon", "EXPIRING_SOON"],
    ])("asks the API for the %s tab, from page 1", async (label, tab) => {
        const asked: URLSearchParams[] = [];
        server.events.on("request:start", ({ request }) => {
            const url = new URL(request.url);
            if (url.pathname.endsWith("/sys/renewals"))
                asked.push(url.searchParams);
        });
        const user = await renderScreen("?page=2");
        await user.click(screen.getByRole("tab", { name: label }));
        await settled();

        expect(Object.fromEntries(asked[0])).toEqual({
            tab: "ALL",
            page: "1",
            size: "5",
        });
        expect(Object.fromEntries(asked.at(-1)!)).toEqual({
            tab,
            page: "0",
            size: "5",
        });
    });

    it("shows only the tab's rows", async () => {
        onlyTenants({
            1003: { paymentStatus: "OVERDUE" },
            1004: { paymentStatus: "PENDING" },
        });
        const user = await renderScreen();
        await user.click(screen.getByRole("tab", { name: "Overdue" }));
        await waitFor(() =>
            expect(namesShown()).toEqual(["HavenCare Services"]),
        );
    });

    it("pages five rows at a time", async () => {
        const user = await renderScreen();
        const first = namesShown();
        expect(first).toHaveLength(5);
        expect(screen.getByText("Page 1 of 10")).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Next" }));
        await waitFor(() => expect(namesShown()).not.toEqual(first));
        expect(screen.getByText("Page 2 of 10")).toBeVisible();
    });

    it("goes back to the last page when the URL names one past it", async () => {
        await renderScreen("?page=99");
        expect(await screen.findByText("Page 10 of 10")).toBeVisible();
    });

    it("searches every page, and clears when nothing matches", async () => {
        const user = await renderScreen();
        const box = screen.getByRole("searchbox", { name: "Search renewals" });
        await user.type(box, "ten-1002");
        await waitFor(() => expect(namesShown()).toEqual(["Bright Care"]));

        await user.type(box, "zzz");
        expect(
            await screen.findByText("No results match these filters"),
        ).toBeVisible();
        expect(screen.queryByText("No subscription renewals yet")).toBeNull();
        await user.click(screen.getByRole("button", { name: "Clear filters" }));
        expect(box).toHaveValue("");
        await waitFor(() => expect(rowsShown()).toHaveLength(5));
    });

    it("never says there are no renewals while a cleared search reloads", async () => {
        // The All tab was never loaded, so the empty search stays until it is.
        const user = await renderScreen("?tab=active");
        await user.type(
            screen.getByRole("searchbox", { name: "Search renewals" }),
            "zzz",
        );
        const clear = await screen.findByRole("button", {
            name: "Clear filters",
        });
        let answer = () => {};
        const held = new Promise<void>(resolve => (answer = resolve));
        let asked = false;
        server.use(
            http.get(RENEWALS_URL, async () => {
                asked = true;
                await held; // Then the usual handler answers.
            }),
        );
        await user.click(clear);
        await waitFor(() => expect(asked).toBe(true));
        expect(screen.queryByText("No subscription renewals yet")).toBeNull();

        answer();
        await waitFor(() => expect(rowsShown()).toHaveLength(5));
    });

    it("reads missing values as not available or not set", async () => {
        onlyTenants({
            1005: {
                planName: null,
                renewalMethod: null,
                renewalDate: null,
                paymentStatus: null,
                subscriptionStatus: null,
            },
        });
        await renderScreen();
        expect(within(table()).getAllByText("Not available")).toHaveLength(3);
        expect(within(table()).getAllByText("Not set")).toHaveLength(2);
    });

    it("shows the empty state with zero figures", async () => {
        getMockStore().tenants = [];
        await renderScreen();
        expect(screen.getByText("No subscription renewals yet")).toBeVisible();
        expect(figure("Active subscriptions")).toHaveTextContent("0");
        expect(screen.queryByRole("table")).toBeNull();
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
    });

    it("asks for both again when the page reopens, so changes show", async () => {
        onlyTenants({
            1005: { paymentStatus: "OVERDUE", subscriptionStatus: "ACTIVE" },
        });
        await renderTenants(
            <Pages
                pages={{
                    renewals: <RenewalsScreen />,
                    payments: <p>Payments</p>,
                }}
            />,
        );
        expect(
            await screen.findByText("Overdue", {
                selector: "[data-slot=badge]",
            }),
        ).toBeVisible();

        await waitFor(() =>
            expect(figure("Active subscriptions")).toHaveTextContent("1"),
        );

        await goTo("payments");
        onlyTenants({
            1005: { paymentStatus: "PAID", subscriptionStatus: "EXPIRED" },
        });
        await goTo("renewals");
        expect(await screen.findByText("Paid")).toBeVisible();
        await waitFor(() =>
            expect(figure("Active subscriptions")).toHaveTextContent("0"),
        );
        expect(figure("Expired / Suspended")).toHaveTextContent("1");
    });
});

describe("when renewals do not load", () => {
    it("keeps the table when only the figures fail, and retries them", async () => {
        server.use(
            http.get(
                `${RENEWALS_URL}/summary`,
                () => fail(409, "Figures are down."),
                { once: true },
            ),
        );
        const user = await renderScreen();
        expect(rowsShown()).toHaveLength(5);
        const figures = within(
            await screen.findByRole("region", { name: "Renewal figures" }),
        );
        expect(figures.getByText("Figures are down.")).toBeVisible();
        await user.click(figures.getByRole("button", { name: "Retry" }));
        expect(await screen.findByText("Active subscriptions")).toBeVisible();
    });

    it("says so when the list fails, and retries it", async () => {
        server.use(
            http.get(RENEWALS_URL, () => fail(409, "Not today."), {
                once: true,
            }),
        );
        const user = await renderTenants(<RenewalsScreen />);
        await user.click(await screen.findByRole("button", { name: "Retry" }));
        await waitFor(() => expect(rowsShown()).toHaveLength(5));
    });

    it("keeps the rows when a later refresh fails", async () => {
        await renderScreen();
        const before = namesShown();
        let refused = 0;
        server.use(
            http.get(RENEWALS_URL, () => {
                refused++;
                return fail(409, "Not today.");
            }),
        );
        comeBack();
        await waitFor(() => expect(refused).toBe(1));
        await settled();
        expect(namesShown()).toEqual(before);
    });

    it("keeps the figures when a later refresh fails", async () => {
        await renderScreen();
        const active = figure("Active subscriptions")?.textContent;
        let failed = 0;
        server.use(
            http.get(`${RENEWALS_URL}/summary`, () => {
                failed++;
                return fail(409, "Figures are down.");
            }),
        );
        comeBack();
        await waitFor(() => expect(failed).toBe(1));
        // Time for the failure to reach the screen.
        await new Promise(resolve => setTimeout(resolve, 100));
        expect(figure("Active subscriptions")).toHaveTextContent(active!);
        expect(screen.queryByText("Figures are down.")).toBeNull();
    });

    it("takes the figures away when a later refresh is refused", async () => {
        await renderScreen();
        expect(figure("Active subscriptions")).toBeVisible();
        server.use(http.get(`${RENEWALS_URL}/summary`, () => fail(403, "No.")));
        comeBack();
        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeVisible();
        expect(screen.queryByText("Active subscriptions")).toBeNull();
    });

    it("shows access denied, with no retry, once access is refused", async () => {
        server.use(
            http.get(RENEWALS_URL, () => fail(403, "No.")),
            http.get(`${RENEWALS_URL}/summary`, () => fail(403, "No.")),
        );
        await renderTenants(<RenewalsScreen />);
        await waitFor(() =>
            expect(
                screen.getAllByText("You don't have access to this."),
            ).toHaveLength(2),
        );
        expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    });
});

describe("renewal status badges", () => {
    const badgeIn = async (row: Partial<RenewalRow>, column: number) => {
        onlyTenants({ 1005: row });
        await renderScreen();
        const cell = within(rowsShown()[0]).getAllByRole("cell")[column];
        return cell.querySelector("[data-slot=badge]");
    };

    it.each([
        ["PAID", "Paid", "success"],
        ["PENDING", "Pending", "warning"],
        ["OVERDUE", "Overdue", "danger"],
        ["NOT_SET", "Not set", "neutral"],
    ] as const)("shows payment %s as %s in %s", async (value, text, tone) => {
        const badge = await badgeIn({ paymentStatus: value }, 4);
        expect(badge).toHaveTextContent(text);
        expect(badge).toHaveAttribute("data-tone", tone);
    });

    it.each([
        ["ACTIVE", "Active", "success"],
        ["EXPIRING_SOON", "Expiring soon", "warning"],
        ["GRACE_PERIOD", "Grace period", "warning"],
        ["EXPIRED", "Expired", "danger"],
        ["SUSPENDED", "Suspended", "danger"],
        ["DEACTIVATED", "Deactivated", "neutral"],
        ["NOT_SET", "Not set", "neutral"],
    ] as const)(
        "shows subscription %s as %s in %s",
        async (value, text, tone) => {
            const badge = await badgeIn({ subscriptionStatus: value }, 5);
            expect(badge).toHaveTextContent(text);
            expect(badge).toHaveAttribute("data-tone", tone);
        },
    );
});

// covers: spec 0021 AC-1
describe("renewals access", () => {
    const navLabels = (permissions: Parameters<typeof buildVisibleNav>[1]) =>
        buildVisibleNav("PLATFORM", permissions).map(entry => entry.label);

    it("opens to a platform admin with Subscription & Billing read", () => {
        const reader = ["SUBSCRIPTION_BILLING.read"] as const;
        expect(resolveRouteAccess("/renewals", reader, "PLATFORM")).toBe(
            "allow",
        );
        expect(navLabels(reader)).toContain("Subscription Renewals");
    });

    it("refuses and hides from a platform admin without it", () => {
        const { portal, permissions } = stubAdminUser(
            "viewer@careconnect.test",
        );
        expect(portal).toBe("PLATFORM");
        expect(resolveRouteAccess("/renewals", permissions, portal)).toBe(
            "deny",
        );
        expect(navLabels(permissions)).not.toContain("Subscription Renewals");
    });

    it("refuses a tenant admin, whatever they hold", () => {
        expect(
            resolveRouteAccess(
                "/renewals",
                ["SUBSCRIPTION_BILLING.read"],
                "TENANT",
            ),
        ).toBe("deny");
    });
});
