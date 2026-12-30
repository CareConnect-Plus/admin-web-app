import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import {
    EMPTY_RENEWAL_COUNTS,
    EMPTY_RENEWALS,
    RENEWALS_STUB,
} from "@/features/renewals/stubs/renewals";
import { resolveRouteAccess } from "@/features/permissions/routes";
import type { RenewalRow } from "@/features/renewals/types";
import { buildVisibleNav } from "@/features/shell/nav";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { RenewalsScreen } from "./RenewalsScreen";

// covers: spec 0021, Figma 4604:117408 (filled) and 4604:117341 (empty)

function renderScreen(
    props: React.ComponentProps<typeof RenewalsScreen> = {},
    searchParams = "",
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser("platform@careconnect.test")));
    render(
        <NuqsTestingAdapter hasMemory searchParams={searchParams}>
            <TestProviders store={store}>
                <RenewalsScreen {...props} />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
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

describe("RenewalsScreen", () => {
    it("shows the four figures and the Figma rows", () => {
        renderScreen();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Subscription Renewal & Expiry Management",
            }),
        ).toBeInTheDocument();
        expect(figure("Active subscriptions")).toHaveTextContent("89");
        expect(figure("Expiring soon")).toHaveTextContent("18");
        expect(figure("In grace period")).toHaveTextContent("6");
        expect(figure("Expired / Suspended")).toHaveTextContent("4");

        expect(rowsShown()).toHaveLength(5);
        expect(
            within(rowsShown()[2])
                .getAllByRole("cell")
                .map(cell => cell.textContent),
        ).toEqual([
            "HavenCare ServicesTen-1003",
            "Starter",
            "Auto-renew",
            "18 Dec 2026",
            "Overdue",
            "Grace period",
        ]);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("has no row links, since there is no detail page", () => {
        renderScreen();
        expect(within(table()).queryByRole("link")).not.toBeInTheDocument();
    });

    it.each([
        ["Active", ["Lagos HomeCare Specialists"]],
        ["Pending", ["Abuja Nursing Group"]],
        [
            "Overdue",
            ["HavenCare Services", "Bright Care", "Grace Specialist Care"],
        ],
        ["Expiring soon", ["Abuja Nursing Group"]],
    ])("shows only matching rows on the %s tab", async (tab, names) => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(screen.getByRole("tab", { name: tab }));
        expect(namesShown()).toEqual(names);
    });

    it("filters by plan and renewal method, and clears when nothing matches", async () => {
        const user = userEvent.setup();
        renderScreen({}, "?plan=PROFESSIONAL&method=MANUAL");
        expect(namesShown()).toEqual([
            "Abuja Nursing Group",
            "Grace Specialist Care",
        ]);

        await user.click(screen.getByRole("tab", { name: "Active" }));
        expect(
            screen.getByText("No results match these filters"),
        ).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Clear filters" }));
        expect(rowsShown()).toHaveLength(5);
    });

    it("applies a filter from the popover", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(screen.getByRole("button", { name: "Filters" }));
        await user.click(
            await screen.findByRole("combobox", { name: "Renewal method" }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Auto-renew" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply" }));
        expect(namesShown()).toEqual([
            "Lagos HomeCare Specialists",
            "HavenCare Services",
        ]);
    });

    it("pages five rows at a time", async () => {
        const user = userEvent.setup();
        const renewals = Array.from({ length: 7 }, (_, n) => ({
            ...RENEWALS_STUB[0],
            id: `row-${n}`,
            name: `Tenant ${n + 1}`,
        }));
        renderScreen({ renewals });
        expect(rowsShown()).toHaveLength(5);
        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(namesShown()).toEqual(["Tenant 6", "Tenant 7"]);
        expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    });

    it("returns to page 1 when the tab changes", async () => {
        const user = userEvent.setup();
        // Seven active rows, so page 2 exists on both tabs.
        const renewals = Array.from({ length: 7 }, (_, n) => ({
            ...RENEWALS_STUB[0],
            id: `row-${n}`,
            name: `Tenant ${n + 1}`,
        }));
        renderScreen({ renewals }, "?page=2");
        expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "Active" }));
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
        expect(rowsShown()).toHaveLength(5);
    });

    it("reads missing values as not available or not set", () => {
        const row: RenewalRow = {
            ...RENEWALS_STUB[0],
            planName: null,
            renewalMethod: null,
            renewalDate: null,
            paymentStatus: null,
            subscriptionStatus: null,
        };
        renderScreen({ renewals: [row] });
        expect(within(table()).getAllByText("Not available")).toHaveLength(3);
        expect(within(table()).getAllByText("Not set")).toHaveLength(2);
    });

    it("shows the empty state with zero figures", () => {
        renderScreen({
            counts: EMPTY_RENEWAL_COUNTS,
            renewals: EMPTY_RENEWALS,
        });
        expect(
            screen.getByText("No subscription renewals yet"),
        ).toBeInTheDocument();
        expect(figure("Active subscriptions")).toHaveTextContent("0");
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });
});

describe("renewal status badges", () => {
    const badgeIn = (row: Partial<RenewalRow>, column: number) => {
        renderScreen({ renewals: [{ ...RENEWALS_STUB[0], ...row }] });
        const cell = within(rowsShown()[0]).getAllByRole("cell")[column];
        return cell.querySelector("[data-slot=badge]");
    };

    it.each([
        ["PAID", "Paid", "success"],
        ["PENDING", "Pending", "warning"],
        ["OVERDUE", "Overdue", "danger"],
        ["NOT_SET", "Not set", "neutral"],
    ] as const)("shows payment %s as %s in %s", (value, text, tone) => {
        const badge = badgeIn({ paymentStatus: value }, 4);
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
    ] as const)("shows subscription %s as %s in %s", (value, text, tone) => {
        const badge = badgeIn({ subscriptionStatus: value }, 5);
        expect(badge).toHaveTextContent(text);
        expect(badge).toHaveAttribute("data-tone", tone);
    });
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
