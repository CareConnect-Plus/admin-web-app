import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: nav.push }),
}));

import { authApi } from "@/features/auth/api/authApi";
import { login, selectUser } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { RoleDetailScreen } from "@/features/roles/components/RoleDetailScreen";
import { REFRESH_FAILED_MESSAGE } from "@/features/roles/hooks/useOwnRoleRefresh";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0007 AC-13 (status switch, deactivate warning, revert on
// failure), AC-14 (delete confirm, blocked dialog, race ROLE_IN_USE), AC-15
// (built in switch and Delete blocked with a reason), AC-16 (switch and
// Delete hidden without configure), AC-17 (self lockout warning and the
// permission refresh), AC-18 (titled error toasts)

const SYS = "/api/v1/admin/sys/roles";
const PLATFORM_OWNER = "20000000-0000-4000-8000-000000000001";
const OPERATIONS_ADMIN = "20000000-0000-4000-8000-000000000002";
const SUPPORT_ADMIN = "20000000-0000-4000-8000-000000000003";
const BILLING_ANALYST = "20000000-0000-4000-8000-000000000005";
const ACCESS_ADMIN = "20000000-0000-4000-8000-000000000006";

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

const stored = (id: string) =>
    getMockStore().roles.PLATFORM.find(role => role.id === id);
const statusSwitch = () => screen.findByRole("switch", { name: "Role Status" });
const serverError = () =>
    HttpResponse.json(
        { error: "INTERNAL", message: "Server error" },
        { status: 500 },
    );

beforeEach(() => {
    nav.push.mockReset();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("Role status switch", () => {
    it("deactivates a role with no holders straight away", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success").mockReturnValue("");
        await signInAs("platform@careconnect.test");
        renderScreen(BILLING_ANALYST);

        const toggle = await statusSwitch();
        expect(toggle).toBeChecked();
        await user.click(toggle);

        await waitFor(() =>
            expect(success).toHaveBeenCalledWith("Role deactivated"),
        );
        expect(stored(BILLING_ANALYST)?.status).toBe("INACTIVE");
        expect(toggle).not.toBeChecked();
        expect(
            screen.getByText("Inactive - Users cannot be assigned this role"),
        ).toBeVisible();
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("activates an inactive role", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success").mockReturnValue("");
        await signInAs("platform@careconnect.test");
        renderScreen(SUPPORT_ADMIN);

        const toggle = await statusSwitch();
        expect(toggle).not.toBeChecked();
        await user.click(toggle);

        await waitFor(() =>
            expect(success).toHaveBeenCalledWith("Role activated"),
        );
        expect(stored(SUPPORT_ADMIN)?.status).toBe("ACTIVE");
        expect(toggle).toBeChecked();
    });

    it("asks before deactivating a role with holders, and stays put on Cancel", async () => {
        const user = userEvent.setup();
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        const toggle = await statusSwitch();
        await user.click(toggle);
        const dialog = await screen.findByRole("alertdialog", {
            name: "Deactivate role?",
        });
        expect(
            within(dialog).getByText(/4 admins hold Operations Admin/),
        ).toBeInTheDocument();
        expect(toggle).toBeChecked();

        await user.click(
            within(dialog).getByRole("button", { name: "Cancel" }),
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(toggle).toBeChecked();
        expect(stored(OPERATIONS_ADMIN)?.status).toBe("ACTIVE");
    });

    it("deactivates a role with holders once confirmed", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success").mockReturnValue("");
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(await statusSwitch());
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Deactivate" }),
        );

        await waitFor(() =>
            expect(success).toHaveBeenCalledWith("Role deactivated"),
        );
        expect(stored(OPERATIONS_ADMIN)?.status).toBe("INACTIVE");
        expect(await statusSwitch()).not.toBeChecked();
    });

    it("goes back and toasts when the change fails", async () => {
        const user = userEvent.setup();
        const error = vi.spyOn(notify, "error").mockReturnValue("");
        server.use(http.patch(apiUrl(`${SYS}/:roleId/status`), serverError));
        await signInAs("platform@careconnect.test");
        renderScreen(BILLING_ANALYST);

        const toggle = await statusSwitch();
        await user.click(toggle);

        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Could not change role status",
                "Server error",
            ),
        );
        expect(toggle).toBeChecked();
        expect(toggle).not.toHaveAttribute("aria-busy");
    });

    it("keeps the warning open when the confirmed change fails", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "error").mockReturnValue("");
        server.use(http.patch(apiUrl(`${SYS}/:roleId/status`), serverError));
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(await statusSwitch());
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Deactivate" }),
        );

        await waitFor(() =>
            expect(
                within(dialog).getByRole("button", { name: "Deactivate" }),
            ).not.toHaveAttribute("aria-busy"),
        );
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
        // Behind the open modal, so outside the accessibility tree.
        expect(
            screen.getByRole("switch", { name: "Role Status", hidden: true }),
        ).toBeChecked();
    });

    it("blocks the switch on a built in role, with the reason", async () => {
        const user = userEvent.setup();
        await signInAs("platform@careconnect.test");
        renderScreen(PLATFORM_OWNER);

        const toggle = await statusSwitch();
        expect(toggle).toHaveAttribute("aria-disabled", "true");
        expect(toggle).toHaveAccessibleDescription(
            /Built in roles cannot be changed/,
        );
        await user.click(toggle);
        expect(toggle).toBeChecked();
        expect(stored(PLATFORM_OWNER)?.status).toBe("ACTIVE");
    });

    it("hides the switch and Delete from an admin who may only read", async () => {
        await signInAs("platform@careconnect.test", [
            "ACCESS_MANAGEMENT.read",
        ] as Permission[]);
        renderScreen(BILLING_ANALYST);

        await screen.findByRole("heading", {
            level: 1,
            name: "Billing Analyst",
        });
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Delete" }),
        ).not.toBeInTheDocument();
    });
});

describe("Delete role", () => {
    it("deletes a role nobody holds once confirmed, then goes to Roles", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success").mockReturnValue("");
        await signInAs("platform@careconnect.test");
        renderScreen(BILLING_ANALYST);

        await user.click(await screen.findByRole("button", { name: "Delete" }));
        const dialog = await screen.findByRole("alertdialog", {
            name: "Delete role?",
        });
        expect(dialog).toHaveTextContent(
            "Are you sure you want to delete the Billing Analyst role? This action cannot be undone.",
        );
        await user.click(
            within(dialog).getByRole("button", { name: "Delete role" }),
        );

        await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/roles"));
        expect(success).toHaveBeenCalledWith("Role deleted");
        expect(stored(BILLING_ANALYST)).toBeUndefined();
    });

    it("blocks the delete of a role with holders, with the count", async () => {
        const user = userEvent.setup();
        await signInAs("platform@careconnect.test");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(await screen.findByRole("button", { name: "Delete" }));
        const dialog = await screen.findByRole("alertdialog", {
            name: "Role cannot be deleted",
        });
        expect(dialog).toHaveTextContent(
            "This role is currently assigned to 4 users. Reassign these users to another role before deleting it.",
        );
        expect(
            within(dialog).queryByRole("button", { name: "Delete role" }),
        ).not.toBeInTheDocument();
        expect(stored(OPERATIONS_ADMIN)).toBeDefined();
    });

    it("swaps the confirm for the block when the role gains holders meanwhile", async () => {
        const user = userEvent.setup();
        server.use(
            http.delete(apiUrl(`${SYS}/:roleId`), () =>
                HttpResponse.json(
                    {
                        error: "ROLE_IN_USE",
                        message: "This role is assigned to users.",
                        details: { assignedUsers: 2 },
                    },
                    { status: 409 },
                ),
            ),
        );
        await signInAs("platform@careconnect.test");
        renderScreen(BILLING_ANALYST);

        await user.click(await screen.findByRole("button", { name: "Delete" }));
        const confirm = await screen.findByRole("alertdialog", {
            name: "Delete role?",
        });
        await user.click(
            within(confirm).getByRole("button", { name: "Delete role" }),
        );

        const blocked = await screen.findByRole("alertdialog", {
            name: "Role cannot be deleted",
        });
        expect(blocked).toHaveTextContent("assigned to 2 users");
        await waitFor(() =>
            expect(
                screen.queryByRole("alertdialog", { name: "Delete role?" }),
            ).not.toBeInTheDocument(),
        );
        expect(nav.push).not.toHaveBeenCalled();
    });

    it("keeps the confirm open and toasts when the delete fails", async () => {
        const user = userEvent.setup();
        const error = vi.spyOn(notify, "error").mockReturnValue("");
        server.use(http.delete(apiUrl(`${SYS}/:roleId`), serverError));
        await signInAs("platform@careconnect.test");
        renderScreen(BILLING_ANALYST);

        await user.click(await screen.findByRole("button", { name: "Delete" }));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Delete role" }),
        );

        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Could not delete role",
                "Server error",
            ),
        );
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
        expect(nav.push).not.toHaveBeenCalled();
    });

    it("blocks Delete on a built in role, with the reason", async () => {
        const user = userEvent.setup();
        await signInAs("platform@careconnect.test");
        renderScreen(PLATFORM_OWNER);

        const button = await screen.findByRole("button", { name: "Delete" });
        expect(button).toHaveAttribute("aria-disabled", "true");
        expect(button).toHaveAccessibleDescription(
            "Built in roles cannot be changed",
        );
        await user.click(button);
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
});

describe("Self lockout from the status switch", () => {
    it("warns before you deactivate your own role, then refreshes your access", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        await signInAs("access@careconnect.test");
        expect(selectUser(store.getState())?.role.id).toBe(ACCESS_ADMIN);
        renderScreen(ACCESS_ADMIN);

        await user.click(await statusSwitch());
        const dialog = await screen.findByRole("alertdialog", {
            name: "You'll lose access to Roles",
        });
        expect(dialog).toHaveTextContent(
            "This change removes your own access to manage roles. Another admin will need to restore it.",
        );
        await user.click(
            within(dialog).getByRole("button", { name: "Save anyway" }),
        );

        await waitFor(() =>
            expect(selectUser(store.getState())?.role.status).toBe("INACTIVE"),
        );
        const me = selectUser(store.getState());
        expect(me?.permissions).toEqual([]);
        expect(me?.canManageAccess).toBe(false);
    });

    it("toasts when your permissions cannot be refreshed", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        const warning = vi.spyOn(notify, "warning").mockReturnValue("");
        await signInAs("access@careconnect.test");
        server.use(http.get(apiUrl("/api/v1/admin/auth/me"), serverError));
        renderScreen(ACCESS_ADMIN);

        await user.click(await statusSwitch());
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Save anyway" }),
        );

        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith(REFRESH_FAILED_MESSAGE),
        );
        expect(stored(ACCESS_ADMIN)?.status).toBe("INACTIVE");
    });
});
