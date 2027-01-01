import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { renderTenants, TENANTS_URL } from "./tenants.test-utils";
import { TenantsScreen } from "./TenantsScreen";

// covers: spec 0029, Figma 4604:117913 (filled) and 4604:118019 (empty)

async function renderScreen(options?: Parameters<typeof renderTenants>[1]) {
    const user = await renderTenants(<TenantsScreen />, options);
    await screen.findByText(/^Page \d+ of/);
    await waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );
    return user;
}

const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        .map(link => link.textContent);
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

describe("TenantsScreen", () => {
    it("shows the figures and five tenants to a page", async () => {
        const user = await renderScreen();

        expect(figure("Total tenants")).toHaveTextContent("50");
        // The API's own counts, not a count of the rows on this page.
        for (const [label, status] of [
            ["Active tenants", "ACTIVE"],
            ["Inactive tenants", "INACTIVE"],
            ["Suspended tenants", "SUSPENDED"],
        ]) {
            const count = getMockStore().tenants.filter(
                ({ tenant }) => tenant.status === status,
            ).length;
            expect(count).toBeGreaterThan(0);
            expect(figure(label)).toHaveTextContent(String(count));
        }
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
        await waitFor(() => expect(names()).not.toContain("Bright Care"));
        expect(names()).toHaveLength(5);
    });

    it("links a row to its tenant and shows its address", async () => {
        await renderScreen();
        const row = screen.getByRole("row", { name: /Lagos HomeCare/ });

        expect(within(row).getByRole("link")).toHaveAttribute(
            "href",
            "/tenants/stub-Ten-1005",
        );
        expect(row).toHaveTextContent("lagos-homecare.careconnect.ng");
        expect(row).toHaveTextContent("Ten-1005");
    });

    it("narrows by status and by plan", async () => {
        const user = await renderScreen({ search: "?plan=ENTERPRISE" });
        await user.click(screen.getByRole("tab", { name: "Deactivated" }));

        await waitFor(() => expect(names()).toEqual(["Bright Care"]));
    });

    it("applies the plan picked in Filters, and resets it", async () => {
        const user = await renderScreen();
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
        const user = await renderScreen();
        await user.click(screen.getByRole("tab", { name: "Inactive" }));

        await waitFor(() =>
            expect(names()).not.toContain("Lagos HomeCare Specialists"),
        );
        const [, ...rows] = screen.getAllByRole("row");
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) expect(row).toHaveTextContent("Inactive");
    });

    it("shows the empty state and zeros with no tenants", async () => {
        getMockStore().tenants = [];
        await renderScreen();

        expect(screen.getByText("No tenants yet")).toBeVisible();
        expect(figure("Total tenants")).toHaveTextContent("0");
        expect(
            screen.getByRole("link", { name: "Provision Tenant" }),
        ).toHaveAttribute("href", "/tenants/new");
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
    });

    it("searches within the tab and the plan, and not in the URL", async () => {
        const user = await renderScreen({ search: "?plan=ENTERPRISE" });
        const box = screen.getByRole("searchbox", { name: "Search tenants" });
        await user.type(box, "lagos homecare");
        await waitFor(() =>
            expect(names()).toEqual(["Lagos HomeCare Specialists"]),
        );

        await user.click(screen.getByRole("tab", { name: "Suspended" }));
        await waitFor(() => expect(screen.queryByText(/^Lagos/)).toBeNull());
        expect(screen.queryByText("No tenants yet")).toBeNull();
        await user.click(screen.getByRole("button", { name: /clear/i }));
        expect(box).toHaveValue("");
        await waitFor(() => expect(names()).toHaveLength(5));
    });

    it("needs both permissions to offer provisioning", async () => {
        await renderScreen({
            permissions: ["TENANT_MANAGEMENT.read", "TENANT_MANAGEMENT.write"],
        });
        expect(screen.queryByRole("link", { name: /Provision/ })).toBeNull();
    });

    it("hides provisioning from a reader", async () => {
        await renderScreen({ permissions: ["TENANT_MANAGEMENT.read"] });

        expect(names()).toHaveLength(5);
        expect(
            screen.queryByRole("link", { name: /Provision/ }),
        ).not.toBeInTheDocument();
    });

    it("leaves the plan filter out without access to plans", async () => {
        await renderScreen({ permissions: ["TENANT_MANAGEMENT.read"] });
        expect(screen.queryByRole("button", { name: /Filters/ })).toBeNull();
    });

    it("says no results, not no tenants, when a tab is empty", async () => {
        getMockStore().tenants = getMockStore().tenants.filter(
            ({ tenant }) => tenant.status !== "DEACTIVATED",
        );
        const user = await renderScreen();
        await user.click(screen.getByRole("tab", { name: "Deactivated" }));

        await waitFor(() =>
            expect(screen.queryByText("Lagos HomeCare Specialists")).toBeNull(),
        );
        expect(screen.queryByText("No tenants yet")).toBeNull();
    });

    it("keeps the table when only the figures fail, and retries them", async () => {
        server.use(
            http.get(
                `${TENANTS_URL}/summary`,
                () =>
                    HttpResponse.json(
                        { error: "OOPS", message: "Figures are down." },
                        { status: 500 },
                    ),
                { once: true },
            ),
        );
        const user = await renderScreen();

        expect(names()).toHaveLength(5);
        const figures = within(
            await screen.findByRole("region", { name: "Tenant figures" }),
        );
        expect(figures.getByText("Figures are down.")).toBeVisible();
        await user.click(figures.getByRole("button"));
        expect(await screen.findByText("Total tenants")).toBeVisible();
    });
});
