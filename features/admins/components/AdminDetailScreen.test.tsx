import { configureStore } from "@reduxjs/toolkit";
import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    PLATFORM_ADMINS_STUB,
    TENANT_ADMINS_STUB,
    setAdminsStub,
} from "@/features/admins/stubs/admins";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { AdminDetailScreen } from "./AdminDetailScreen";

// covers: spec 0028, Figma 4604:139432 (pending), 4636:147562 (active),
// 4636:147863 (menu) and the suspend and deactivate dialogs

const { notFound, push } = vi.hoisted(() => ({
    notFound: vi.fn(() => {
        throw new Error("NOT_FOUND");
    }),
    push: vi.fn(),
}));
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    notFound,
    useRouter: () => ({ push }),
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/lib/notify", () => ({ notify: { success: toast } }));

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const TENANT_ADMIN = stubAdminUser("owner@careconnect.test");
const ACTIVE = "stub-adm-00124";
const PENDING = "stub-adm-00122";
const SUSPENDED = "stub-adm-00121";
const DEACTIVATED = "stub-adm-00119";

function renderScreen(adminId: string, admin: AdminUser = SUPER_ADMIN) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <TestProviders store={store}>
            <AdminDetailScreen adminId={adminId} />
        </TestProviders>,
    );
    return userEvent.setup();
}

const button = (name: string) => screen.getByRole("button", { name });
const value = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const buttons = () =>
    screen.queryAllByRole("button").map(b => b.textContent || b.ariaLabel);

async function chooseAction(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
) {
    await user.click(button("More actions"));
    await user.click(await screen.findByRole("menuitem", { name }));
}

beforeEach(() => {
    setAdminsStub("PLATFORM", PLATFORM_ADMINS_STUB);
    setAdminsStub("TENANT", TENANT_ADMINS_STUB);
    push.mockClear();
    toast.mockClear();
});

describe("AdminDetailScreen", () => {
    it("shows the account and its access", () => {
        renderScreen(ACTIVE);
        expect(
            screen.getByRole("heading", { level: 1, name: "Chidi Okonkwo" }),
        ).toBeVisible();
        expect(value("Admin ID")).toHaveTextContent("ADM-00124");
        expect(value("Role")).toHaveTextContent("Operations Admin");
        expect(value("Date created")).toHaveTextContent("20 Dec 2026");
        expect(value("Invited by")).toHaveTextContent("John Akinola");
        expect(value("MFA status")).toHaveTextContent("Enabled");
        expect(value("Last login")).toHaveTextContent("23 Dec 2026");
        expect(value("Active sessions")).toHaveTextContent("1 Session");
    });

    it("offers only what each status allows", () => {
        renderScreen(PENDING);
        expect(buttons()).toEqual(["Cancel Invitation", "Resend Invitation"]);
        expect(value("Last login")).toHaveTextContent("Never");
    });

    it("offers nothing on a deactivated admin, or to a read only admin", () => {
        renderScreen(DEACTIVATED);
        expect(buttons()).toEqual([]);
        renderScreen(ACTIVE, stubAdminUser("viewer@careconnect.test"));
        expect(buttons()).toEqual([]);
    });

    it("does not let you change your own status", () => {
        renderScreen(ACTIVE, { ...SUPER_ADMIN, id: ACTIVE });
        expect(buttons()).toEqual(["Edit"]);
    });

    it("suspends an admin", async () => {
        const user = renderScreen(ACTIVE);
        await chooseAction(user, "Suspend admin");
        const dialog = await screen.findByRole("dialog", {
            name: "Suspend Admin",
        });
        const form = within(dialog);
        const submit = () =>
            form.getByRole("button", { name: "Suspend Admin" });
        expect(submit()).toHaveAccessibleDescription(
            "Choose a reason and an effective date first",
        );

        await user.click(
            form.getByRole("combobox", { name: "Reason for Suspension" }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Security concern" }),
        );
        await user.click(form.getByRole("button", { name: /Effective Date/ }));
        const today = await screen.findByRole("button", { name: /^Today/ });
        await user.click(today);
        await user.click(form.getByRole("checkbox"));
        await user.click(submit());

        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(toast).toHaveBeenCalledWith(
            "Admin suspended successfully",
            expect.any(String),
        );
        expect(screen.getByText("Suspended")).toBeVisible();
        expect(value("Active sessions")).toHaveTextContent("None");
    });

    it("deactivates an admin for good, leaving no actions", async () => {
        const user = renderScreen(ACTIVE);
        await chooseAction(user, "Deactivate admin");
        const dialog = await screen.findByRole("dialog", {
            name: "Deactivate Admin",
        });
        const form = within(dialog);
        expect(form.getByText(/permanently revoke/)).toBeVisible();

        await user.click(
            form.getByRole("combobox", { name: "Reason for Deactivation" }),
        );
        await user.click(
            await screen.findByRole("option", {
                name: "Role no longer needed",
            }),
        );
        await user.click(form.getByRole("button", { name: /Effective Date/ }));
        await user.click(await screen.findByRole("button", { name: /^Today/ }));
        await user.click(
            form.getByRole("button", { name: "Deactivate Admin" }),
        );

        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(toast).toHaveBeenCalledWith(
            "Admin deactivated successfully",
            expect.any(String),
        );
        expect(screen.getByText("Deactivated")).toBeVisible();
        expect(value("Active sessions")).toHaveTextContent("None");
        expect(buttons()).toEqual([]);
    });

    it("keeps the additional details to 500 characters", async () => {
        const user = renderScreen(ACTIVE);
        await chooseAction(user, "Suspend admin");
        const details = await screen.findByLabelText("Additional Details");
        await user.click(details);
        await user.paste("a".repeat(501));
        expect(details).toHaveValue("a".repeat(500));
    });

    it("reactivates a suspended admin", async () => {
        const user = renderScreen(SUSPENDED);
        await chooseAction(user, "Reactivate admin");
        await user.click(
            await screen.findByRole("button", { name: "Reactivate" }),
        );
        expect(await screen.findByText("Active")).toBeVisible();
    });

    it("changes a role, with the name and email locked", async () => {
        const user = renderScreen(ACTIVE);
        await user.click(button("Edit"));
        const form = within(
            await screen.findByRole("dialog", { name: "Edit Admin" }),
        );
        expect(form.getByLabelText("Fullname")).toBeDisabled();
        expect(form.getByLabelText("Email Address")).toBeDisabled();
        await user.click(form.getByRole("combobox", { name: "Role" }));
        await user.click(
            await screen.findByRole("option", { name: "Support Admin" }),
        );
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await waitFor(() =>
            expect(value("Role")).toHaveTextContent("Support Admin"),
        );
    });

    it("resends an invitation", async () => {
        const user = renderScreen(PENDING);
        await user.click(button("Resend Invitation"));
        await waitFor(() =>
            expect(toast).toHaveBeenCalledWith(
                "Invitation resent",
                expect.any(String),
            ),
        );
    });

    it("cancels an invitation and returns to the list", async () => {
        const user = renderScreen(PENDING);
        await user.click(button("Cancel Invitation"));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel Invitation" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/admins"));
        expect(notFound).not.toHaveBeenCalled();
    });

    it("shows a tenant admin their organisation's admin, and changes the role", async () => {
        const user = renderScreen("stub-tenant-adm-00124", TENANT_ADMIN);
        expect(value("Admin ID")).toHaveTextContent("ADM-00124");
        expect(value("Email address")).toHaveTextContent(
            "chidi.okonkwo@brightcare.com",
        );
        expect(value("Role")).toHaveTextContent("Operations Manager");
        expect(value("Invited by")).toHaveTextContent("Helen Adeyemi");
        expect(buttons()).toEqual(["Edit", "More actions"]);

        await user.click(button("Edit"));
        const form = within(
            await screen.findByRole("dialog", { name: "Edit Admin" }),
        );
        await user.click(form.getByRole("combobox", { name: "Role" }));
        await user.click(
            await screen.findByRole("option", { name: "Clinical Manager" }),
        );
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await waitFor(() =>
            expect(value("Role")).toHaveTextContent("Clinical Manager"),
        );
    });

    it.each([
        {
            menu: "Suspend admin",
            title: "Suspend Admin",
            reasonLabel: "Reason for Suspension",
            reason: "Security concern",
            toastTitle: "Admin suspended successfully",
            status: "Suspended",
            left: ["Edit", "More actions"],
        },
        {
            menu: "Deactivate admin",
            title: "Deactivate Admin",
            reasonLabel: "Reason for Deactivation",
            reason: "Role no longer needed",
            toastTitle: "Admin deactivated successfully",
            status: "Deactivated",
            left: [],
        },
    ])(
        "lets a tenant admin choose $menu, leaving the platform's admin alone",
        async ({
            menu,
            title,
            reasonLabel,
            reason,
            toastTitle,
            status,
            left,
        }) => {
            const user = renderScreen("stub-tenant-adm-00124", TENANT_ADMIN);
            await chooseAction(user, menu);
            const dialog = await screen.findByRole("dialog", { name: title });
            const form = within(dialog);
            await user.click(form.getByRole("combobox", { name: reasonLabel }));
            await user.click(
                await screen.findByRole("option", { name: reason }),
            );
            await user.click(
                form.getByRole("button", { name: /Effective Date/ }),
            );
            await user.click(
                await screen.findByRole("button", { name: /^Today/ }),
            );
            await user.click(form.getByRole("button", { name: title }));

            await waitFor(() => expect(dialog).not.toBeInTheDocument());
            expect(toast).toHaveBeenCalledWith(toastTitle, expect.any(String));
            expect(screen.getByText(status)).toBeVisible();
            expect(value("Active sessions")).toHaveTextContent("None");
            expect(buttons()).toEqual(left);

            // The platform's own ADM-00124 is still active.
            cleanup();
            renderScreen(ACTIVE);
            expect(screen.getByText("Active")).toBeVisible();
        },
    );

    it("lets a tenant admin cancel an invitation, leaving the platform's alone", async () => {
        const user = renderScreen("stub-tenant-adm-00122", TENANT_ADMIN);
        await user.click(button("Cancel Invitation"));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel Invitation" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/admins"));
        expect(toast).toHaveBeenCalledWith(
            "Invitation cancelled",
            expect.any(String),
        );

        // Gone from the tenant's list, but not from the platform's.
        cleanup();
        const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() =>
            renderScreen("stub-tenant-adm-00122", TENANT_ADMIN),
        ).toThrow("NOT_FOUND");
        quiet.mockRestore();
        cleanup();
        renderScreen(PENDING);
        expect(screen.getByText("Pending Invitation")).toBeVisible();
    });

    it("shows the not found page for an unknown admin, or another portal's", () => {
        const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderScreen("nope")).toThrow("NOT_FOUND");
        expect(() => renderScreen(ACTIVE, TENANT_ADMIN)).toThrow("NOT_FOUND");
        expect(() => renderScreen("stub-tenant-adm-00124")).toThrow(
            "NOT_FOUND",
        );
        quiet.mockRestore();
    });
});
