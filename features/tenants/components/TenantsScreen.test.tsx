import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { setTenantsStub, TENANTS_STUB } from "@/features/tenants/stubs/tenants";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { TenantsScreen } from "./TenantsScreen";

// covers: spec 0029, Figma 4604:117913 (filled) and 4604:118019 (empty)

function renderScreen({ searchParams = "", readOnly = false } = {}) {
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
        <NuqsTestingAdapter hasMemory searchParams={searchParams}>
            <TestProviders store={store}>
                <TenantsScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        .map(link => link.textContent);
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

beforeEach(() => setTenantsStub(TENANTS_STUB));

describe("TenantsScreen", () => {
    it("shows the figures and five tenants to a page", async () => {
        const user = renderScreen();

        expect(figure("Total tenants")).toHaveTextContent("128");
        expect(figure("Active tenants")).toHaveTextContent("96");
        expect(figure("Inactive tenants")).toHaveTextContent("20");
        expect(figure("Suspended tenants")).toHaveTextContent("12");
        expect(names()).toEqual([
            "Lagos HomeCare Specialists",
            "Abuja Nursing Group",
            "HavenCare Services",
            "Bright Care",
            "Grace Specialist Care",
        ]);
        expect(screen.getByText("Page 1 of 10")).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(screen.getByText("Page 2 of 10")).toBeVisible();
        expect(names()).not.toContain("Bright Care");
    });

    it("links a row to its tenant and shows its address", () => {
        renderScreen();
        const row = screen.getByRole("row", { name: /Lagos HomeCare/ });

        expect(within(row).getByRole("link")).toHaveAttribute(
            "href",
            "/tenants/stub-Ten-1005",
        );
        expect(row).toHaveTextContent("lagos-homecare.careconnect.ng");
        expect(row).toHaveTextContent("Ten-1005");
    });

    it("narrows by status and by plan", async () => {
        const user = renderScreen({ searchParams: "?plan=ENTERPRISE" });
        await user.click(screen.getByRole("tab", { name: "Deactivated" }));

        expect(names()).toEqual(["Bright Care"]);
    });

    it("applies the plan picked in Filters, and resets it", async () => {
        const user = renderScreen();
        await user.click(screen.getByRole("button", { name: /Filters/ }));
        await user.click(await screen.findByLabelText("Subscription plan"));
        await user.click(
            await screen.findByRole("option", { name: "Starter" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply" }));

        await waitFor(() => expect(names()[0]).toBe("HavenCare Services"));
        const [, ...rows] = within(screen.getByRole("table")).getAllByRole(
            "row",
        );
        expect(rows).toHaveLength(5);
        for (const row of rows) expect(row).toHaveTextContent("Starter");

        await user.click(screen.getByRole("button", { name: /Filters/ }));
        await user.click(await screen.findByRole("button", { name: "Reset" }));
        await waitFor(() =>
            expect(names()[0]).toBe("Lagos HomeCare Specialists"),
        );
    });

    it("lists tenants nobody has signed in to under Inactive", async () => {
        const user = renderScreen();
        await user.click(screen.getByRole("tab", { name: "Inactive" }));

        for (const badge of screen.getAllByText("Inactive", {
            selector: "[data-slot=badge]",
        })) {
            expect(badge).toBeVisible();
        }
        expect(names()).not.toContain("Lagos HomeCare Specialists");
    });

    it("shows the empty state and zeros with no tenants", () => {
        setTenantsStub([]);
        renderScreen();

        expect(screen.getByText("No tenants yet")).toBeVisible();
        expect(figure("Total tenants")).toHaveTextContent("0");
        expect(
            screen.getByRole("link", { name: "Provision Tenant" }),
        ).toHaveAttribute("href", "/tenants/new");
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
    });

    it("hides provisioning from a reader", () => {
        renderScreen({ readOnly: true });

        expect(names()).toHaveLength(5);
        expect(
            screen.queryByRole("link", { name: /Provision/ }),
        ).not.toBeInTheDocument();
    });
});
