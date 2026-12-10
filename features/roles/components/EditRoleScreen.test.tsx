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
import { EditRoleScreen } from "@/features/roles/components/EditRoleScreen";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0007 AC-9 (prefilled values, No changes yet, PUT, unknown keys
// dropped, deactivate warning), AC-10 (Cancel), AC-13 (warning copy and the
// action contract), AC-15 (built in block, SYSTEM_ROLE_LOCKED), AC-18 (not
// found, titled error toast), AC-17 (self lockout warning and the permission
// refresh after an edit to your own role)

const SYS = "/api/v1/admin/sys/roles";
const PLATFORM_OWNER = "20000000-0000-4000-8000-000000000001";
const OPERATIONS_ADMIN = "20000000-0000-4000-8000-000000000002";
const BILLING_ANALYST = "20000000-0000-4000-8000-000000000005";

const ACCESS_ADMIN = "20000000-0000-4000-8000-000000000006";

async function signIn(email = "platform@careconnect.test") {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

function renderScreen(roleId: string) {
    render(
        <TestProviders store={store}>
            <EditRoleScreen roleId={roleId} />
        </TestProviders>,
    );
}

const nameField = () => screen.findByLabelText(/Role Name/);
const saveButton = () => screen.getByRole("button", { name: "Save Changes" });
const stored = (id: string) =>
    getMockStore().roles.PLATFORM.find(role => role.id === id);

beforeEach(async () => {
    nav.push.mockReset();
    await signIn();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("EditRoleScreen", () => {
    it("opens with the role's values and blocks Save until something changes", async () => {
        renderScreen(OPERATIONS_ADMIN);

        expect(
            screen.getByRole("heading", { level: 1, name: "Edit Role" }),
        ).toBeInTheDocument();
        expect(await nameField()).toHaveValue("Operations Admin");
        expect(screen.getByRole("switch")).toBeChecked();
        expect(
            await screen.findByRole("checkbox", {
                name: "Tenant Management: Write",
            }),
        ).toBeChecked();
        expect(
            screen.getByRole("checkbox", { name: "Access Management: Read" }),
        ).not.toBeChecked();
        expect(saveButton()).toHaveAttribute("aria-disabled", "true");
        expect(saveButton()).toHaveAccessibleDescription("No changes yet");
    });

    it("saves the change, then goes to the role with a toast", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success").mockReturnValue("");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(
            await screen.findByRole("checkbox", {
                name: "Access Management: Read",
            }),
        );
        expect(saveButton()).not.toHaveAttribute("aria-disabled");
        await user.click(saveButton());

        await waitFor(() =>
            expect(nav.push).toHaveBeenCalledWith(`/roles/${OPERATIONS_ADMIN}`),
        );
        expect(success).toHaveBeenCalledWith("Role updated");
        const read = stored(OPERATIONS_ADMIN)
            ?.permissions.filter(p => p.read)
            .map(p => p.module);
        expect(read).toEqual([
            "TENANT_MANAGEMENT",
            "SUBSCRIPTION_BILLING",
            "PLATFORM_MONITORING",
            "ACCESS_MANAGEMENT",
        ]);
    });

    it("drops a module key the module list no longer has", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        stored(OPERATIONS_ADMIN)?.permissions.push({
            // A key the wire enum no longer lists.
            module: "RETIRED" as never,
            label: "Retired",
            read: true,
            write: false,
            configure: false,
        });
        renderScreen(OPERATIONS_ADMIN);

        await user.clear(await nameField());
        await user.type(await nameField(), "Operations Lead");
        await screen.findAllByRole("checkbox");
        await user.click(saveButton());

        await waitFor(() => expect(nav.push).toHaveBeenCalled());
        expect(
            stored(OPERATIONS_ADMIN)?.permissions.map(p => p.module),
        ).not.toContain("RETIRED");
        expect(stored(OPERATIONS_ADMIN)?.name).toBe("Operations Lead");
    });

    it("warns before deactivating a role with holders, then saves", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        renderScreen(OPERATIONS_ADMIN);

        await user.click(await screen.findByRole("switch"));
        await screen.findAllByRole("checkbox");
        await user.click(saveButton());

        const dialog = await screen.findByRole("alertdialog", {
            name: "Deactivate role?",
        });
        expect(
            within(dialog).getByText(
                "4 admins hold Operations Admin. They lose its permissions until you reactivate it, and the role can't be assigned while inactive.",
            ),
        ).toBeInTheDocument();
        expect(stored(OPERATIONS_ADMIN)?.status).toBe("ACTIVE");

        await user.click(
            within(dialog).getByRole("button", { name: "Deactivate" }),
        );
        await waitFor(() => expect(nav.push).toHaveBeenCalled());
        expect(stored(OPERATIONS_ADMIN)?.status).toBe("INACTIVE");
    });

    it("saves nothing when the deactivate warning is cancelled", async () => {
        const user = userEvent.setup();
        renderScreen(OPERATIONS_ADMIN);

        await user.click(await screen.findByRole("switch"));
        await screen.findAllByRole("checkbox");
        await user.click(saveButton());
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel" }),
        );

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(stored(OPERATIONS_ADMIN)?.status).toBe("ACTIVE");
        expect(nav.push).not.toHaveBeenCalled();
    });

    it("keeps the warning open and toasts when the save fails", async () => {
        const user = userEvent.setup();
        const error = vi.spyOn(notify, "error").mockReturnValue("");
        server.use(
            http.put(apiUrl(`${SYS}/:roleId`), () =>
                HttpResponse.json(
                    { error: "INTERNAL", message: "Server error" },
                    { status: 500 },
                ),
            ),
        );
        renderScreen(OPERATIONS_ADMIN);

        await user.click(await screen.findByRole("switch"));
        await screen.findAllByRole("checkbox");
        await user.click(saveButton());
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Deactivate" }),
        );

        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Could not update role",
                "Server error",
            ),
        );
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
        expect(nav.push).not.toHaveBeenCalled();
    });

    it("deactivates a role with no holders without asking", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        renderScreen(BILLING_ANALYST);

        await user.click(await screen.findByRole("switch"));
        await screen.findAllByRole("checkbox");
        await user.click(saveButton());

        await waitFor(() => expect(nav.push).toHaveBeenCalled());
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(stored(BILLING_ANALYST)?.status).toBe("INACTIVE");
    });

    it("goes back to the role when the server says it is locked", async () => {
        const user = userEvent.setup();
        const error = vi.spyOn(notify, "error").mockReturnValue("");
        server.use(
            http.put(apiUrl(`${SYS}/:roleId`), () =>
                HttpResponse.json(
                    {
                        error: "SYSTEM_ROLE_LOCKED",
                        message: "Built in roles cannot be changed.",
                    },
                    { status: 409 },
                ),
            ),
        );
        renderScreen(BILLING_ANALYST);

        await user.type(await nameField(), "s");
        await screen.findAllByRole("checkbox");
        await user.click(saveButton());

        await waitFor(() =>
            expect(nav.push).toHaveBeenCalledWith(`/roles/${BILLING_ANALYST}`),
        );
        expect(error).toHaveBeenCalledWith(
            "Could not update role",
            "Built in roles cannot be changed.",
        );
    });

    it("shows a block, never the form, for a built in role", async () => {
        renderScreen(PLATFORM_OWNER);

        expect(
            await screen.findByText("Built in roles cannot be changed"),
        ).toBeVisible();
        expect(
            screen.getByRole("link", { name: "Back to role" }),
        ).toHaveAttribute("href", `/roles/${PLATFORM_OWNER}`);
        expect(screen.queryByLabelText(/Role Name/)).not.toBeInTheDocument();
    });

    it("says the role no longer exists for an unknown id", async () => {
        renderScreen("20000000-0000-4000-8000-999999999999");

        expect(
            await screen.findByText("This role no longer exists"),
        ).toBeVisible();
    });

    it("returns to the role at once on Cancel with no changes", async () => {
        const user = userEvent.setup();
        renderScreen(OPERATIONS_ADMIN);

        await nameField();
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        expect(nav.push).toHaveBeenCalledWith(`/roles/${OPERATIONS_ADMIN}`);
    });
});

describe("EditRoleScreen self lockout", () => {
    beforeEach(async () => {
        await signIn("access@careconnect.test");
    });

    it("warns before you untick your own Configure, then refreshes your access", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        renderScreen(ACCESS_ADMIN);

        await user.click(
            await screen.findByRole("checkbox", {
                name: "Access Management: Configure",
            }),
        );
        await user.click(saveButton());
        const dialog = await screen.findByRole("alertdialog", {
            name: "You'll lose access to Roles",
        });
        expect(nav.push).not.toHaveBeenCalled();
        await user.click(
            within(dialog).getByRole("button", { name: "Save anyway" }),
        );

        await waitFor(() =>
            expect(nav.push).toHaveBeenCalledWith(`/roles/${ACCESS_ADMIN}`),
        );
        const me = selectUser(store.getState());
        expect(me?.permissions).toContain("ACCESS_MANAGEMENT.read");
        expect(me?.permissions).not.toContain("ACCESS_MANAGEMENT.configure");
        expect(me?.canManageAccess).toBe(false);
    });

    it("saves an edit to your own role that keeps your access without asking", async () => {
        const user = userEvent.setup();
        vi.spyOn(notify, "success").mockReturnValue("");
        renderScreen(ACCESS_ADMIN);

        await user.click(
            await screen.findByRole("checkbox", {
                name: "Tenant Management: Read",
            }),
        );
        await user.click(saveButton());

        await waitFor(() => expect(nav.push).toHaveBeenCalled());
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(selectUser(store.getState())?.permissions).toContain(
            "TENANT_MANAGEMENT.read",
        );
    });
});
