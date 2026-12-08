import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: nav.push }),
}));

import { authApi } from "@/features/auth/api/authApi";
import { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { RoleDetailScreen } from "@/features/roles/components/RoleDetailScreen";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0007 AC-11 (header, info card, built in note, read only
// matrix), AC-12 (admins dialog), AC-15 (built in Edit blocked with a
// reason), AC-16 (Edit hidden without configure), AC-18 (not found)

const SYS = "/api/v1/admin/sys/roles";
const PLATFORM_OWNER = "20000000-0000-4000-8000-000000000001";
const OPERATIONS_ADMIN = "20000000-0000-4000-8000-000000000002";
const BILLING_ANALYST = "20000000-0000-4000-8000-000000000005";
const TENANT_ADMIN = "20000000-0000-4000-8000-000000000011";
const KYC_OFFICER = "20000000-0000-4000-8000-000000000013";

async function signInAs(email: string, permissions?: Permission[]) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    const user = stubAdminUser(email);
    store.dispatch(login(permissions ? { ...user, permissions } : user));
}

function renderScreen(roleId: string) {
    render(
        <TestProviders store={store}>
            <RoleDetailScreen roleId={roleId} />
        </TestProviders>,
    );
}

const permissionsTable = () =>
    screen.findByRole("table", { name: /Permissions granted by/ });

/** The Read, Write and Configure cells of one module's row, as spoken. */
function rowFlags(table: HTMLElement, module: string) {
    const row = within(table)
        .getByRole("rowheader", { name: module })
        .closest("tr") as HTMLElement;
    return within(row)
        .getAllByRole("cell")
        .map(cell => cell.textContent);
}

describe("RoleDetailScreen", () => {
    it("shows the header, the information card and a read only matrix", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Operations Admin",
            }),
        ).toBeInTheDocument();
        expect(screen.getByText("Active")).toBeInTheDocument();
        expect(
            screen.getByText("Manages tenants, subscriptions, and billing."),
        ).toBeInTheDocument();
        const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
        expect(within(crumbs).getByText("Settings")).toBeInTheDocument();
        expect(
            within(crumbs).getByRole("link", { name: "Roles" }),
        ).toHaveAttribute("href", "/roles");

        const info = screen
            .getByRole("heading", { name: "Role information" })
            .closest("section") as HTMLElement;
        expect(within(info).getByText("17 Nov 2026")).toBeInTheDocument();
        expect(within(info).getByText("Stub Platform Owner")).toBeVisible();

        expect(
            screen.getByText(
                "Review the access granted to this role across the platform.",
            ),
        ).toBeInTheDocument();
        const table = await permissionsTable();
        expect(within(table).getAllByRole("rowheader")).toHaveLength(6);
        expect(rowFlags(table, "Tenant Management")).toEqual([
            "Granted",
            "Granted",
            "Not granted",
        ]);
        expect(rowFlags(table, "Access Management")).toEqual([
            "Not granted",
            "Not granted",
            "Not granted",
        ]);
        expect(screen.queryByText("Platform access")).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
            "href",
            `/roles/edit/${OPERATIONS_ADMIN}`,
        );
    });

    it("lists the role's admins in a dialog", async () => {
        const user = userEvent.setup();
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(
            await screen.findByRole("button", { name: "View all 4 admins" }),
        );
        const dialog = await screen.findByRole("dialog", {
            name: "Admins assigned to Operations Admin",
        });
        const rows = await within(dialog).findAllByRole("listitem");
        expect(rows).toHaveLength(4);
        expect(within(rows[0]).getByText("Seun Adesanya")).toBeVisible();
        expect(
            within(rows[0]).getByText("seun@careconnect.test"),
        ).toBeVisible();
        expect(within(rows[0]).getByText("Active")).toBeVisible();
        expect(within(rows[0]).getByText("1 Oct 2026")).toBeVisible();
        expect(within(rows[3]).getByText("Suspended")).toBeVisible();
    });

    it("shows Retry when the admins list fails", async () => {
        const user = userEvent.setup();
        server.use(
            http.get(apiUrl(`${SYS}/:roleId/users`), () =>
                HttpResponse.json(
                    { error: "INTERNAL", message: "Server error" },
                    { status: 500 },
                ),
            ),
        );
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(
            await screen.findByRole("button", { name: "View all 4 admins" }),
        );
        const dialog = await screen.findByRole("dialog");
        expect(
            await within(dialog).findByRole("button", { name: "Retry" }),
        ).toBeInTheDocument();
    });

    it("says no admins are assigned, with no button", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen(BILLING_ANALYST);

        expect(await screen.findByText("No admins assigned")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /View all/ }),
        ).not.toBeInTheDocument();
    });

    it("blocks Edit on a built in role and shows the platform note", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen(PLATFORM_OWNER);

        const edit = await screen.findByRole("button", { name: "Edit" });
        expect(edit).toHaveAttribute("aria-disabled", "true");
        expect(edit).toHaveAccessibleDescription(
            "Built in roles cannot be changed",
        );
        expect(screen.getByText("Platform access")).toBeVisible();
    });

    it("shows the tenant note, hint and eleven modules on the tenant portal", async () => {
        await signInAs("owner@brightcare.test");
        renderScreen(TENANT_ADMIN);

        expect(await screen.findByText("Full tenant access")).toBeVisible();
        expect(
            screen.getByText(
                "Review the access granted to this role across your tenant.",
            ),
        ).toBeInTheDocument();
        const table = await permissionsTable();
        expect(within(table).getAllByRole("rowheader")).toHaveLength(11);
        expect(rowFlags(table, "Support")).toEqual([
            "Granted",
            "Granted",
            "Granted",
        ]);
    });

    it("hides Edit from an admin who may only read access settings", async () => {
        await signInAs("owner@brightcare.test", [
            "ACCESS_MANAGEMENT.read",
        ] as Permission[]);
        renderScreen(KYC_OFFICER);

        await screen.findByRole("heading", { level: 1, name: "KYC Officer" });
        expect(
            screen.queryByRole("link", { name: "Edit" }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Edit" }),
        ).not.toBeInTheDocument();
    });

    it("says the role no longer exists for an unknown id", async () => {
        await signInAs("platform@careconnect.test");
        renderScreen("20000000-0000-4000-8000-999999999999");

        expect(
            await screen.findByText("This role no longer exists"),
        ).toBeVisible();
        expect(
            screen.getByRole("link", { name: "Back to Roles" }),
        ).toHaveAttribute("href", "/roles");
    });
});
