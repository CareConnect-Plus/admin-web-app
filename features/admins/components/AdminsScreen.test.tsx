import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    PLATFORM_ADMINS_STUB,
    setPlatformAdminsStub,
} from "@/features/admins/stubs/platformAdmins";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { AdminsPageScreen } from "./AdminsScreen";

// covers: spec 0028, Figma 4604:139177 (filled), 4604:139122 (empty),
// 4636:147900 (filters) and 4604:140702 (Add Admin)

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/lib/notify", () => ({ notify: { success: toast } }));

function renderScreen({
    search = "",
    email = "platform@careconnect.test",
} = {}) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter hasMemory searchParams={search}>
            <TestProviders store={store}>
                <AdminsPageScreen />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        // Without the initials of the decorative avatar.
        .map(link => link.textContent?.replace(/^[A-Z]{2}(?=[A-Z])/, ""));
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

beforeEach(() => setPlatformAdminsStub(PLATFORM_ADMINS_STUB));

describe("AdminsPageScreen", () => {
    it("shows the figures and the admins, each linking to its page", () => {
        renderScreen();

        expect(figure("Total users")).toHaveTextContent("6");
        expect(figure("Active")).toHaveTextContent("3");
        expect(figure("Pending invitations")).toHaveTextContent("1");
        expect(names()).toHaveLength(6);
        expect(screen.getByRole("link", { name: "Sarah Eze" })).toHaveAttribute(
            "href",
            "/admins/stub-adm-00123",
        );
        const row = screen.getByRole("row", { name: /Sola Akinwale/ });
        expect(row).toHaveTextContent("sola.akinwale@careconnect.com");
        expect(row).toHaveTextContent("Support Admin");
        expect(row).toHaveTextContent("11 Nov 2026");
        expect(row).toHaveTextContent("Suspended");
    });

    it("keeps the tenant portal on its coming soon page", () => {
        renderScreen({ email: "owner@careconnect.test" });
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(screen.queryByText("Admin Management")).not.toBeInTheDocument();
    });

    it("filters by status tab", async () => {
        const user = renderScreen();
        await user.click(
            screen.getByRole("tab", { name: "Pending Invitation" }),
        );
        await waitFor(() => expect(names()).toEqual(["Esther Taiwo"]));
        expect(figure("Total users")).toHaveTextContent("6");
    });

    it("reads the date range from the URL, both ends included", () => {
        renderScreen({ search: "?from=2026-11-11&to=2026-11-25" });
        expect(names()).toEqual(["Esther Taiwo", "Sola Akinwale"]);
    });

    it("applies and clears a role filter", async () => {
        const user = renderScreen();
        await user.click(screen.getByRole("button", { name: "Filters" }));
        const apply = await screen.findByRole("button", {
            name: "Apply Filter",
        });
        expect(apply).toHaveAccessibleDescription("No changes yet");

        await user.click(
            screen.getByRole("checkbox", { name: "Platform Owner" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply Filter" }));
        await waitFor(() => expect(names()).toEqual(["Sarah Eze"]));

        await user.click(
            screen.getByRole("button", { name: /Filters.*1\s*active/ }),
        );
        await user.click(await screen.findByRole("button", { name: "Clear" }));
        await waitFor(() => expect(names()).toHaveLength(6));
    });

    it("invites an admin, who joins the list as pending", async () => {
        const user = renderScreen();
        await user.click(screen.getByRole("button", { name: "Add Admin" }));
        const dialog = await screen.findByRole("dialog", { name: "Add Admin" });
        const form = within(dialog);
        expect(
            form.getByRole("button", { name: "Send Invite" }),
        ).toHaveAccessibleDescription("Fill in every field first");

        await user.type(form.getByLabelText("Fullname"), "Ada Obi");
        // An email in use is refused, whatever its case.
        await user.type(
            form.getByLabelText("Email Address"),
            "Sarah.Eze@careconnect.com",
        );
        await user.click(form.getByRole("combobox", { name: "Role" }));
        await user.click(
            await screen.findByRole("option", { name: "Support Admin" }),
        );
        await user.click(form.getByRole("button", { name: "Send Invite" }));
        expect(
            await form.findByText("An admin already uses this email"),
        ).toBeVisible();

        await user.clear(form.getByLabelText("Email Address"));
        await user.type(
            form.getByLabelText("Email Address"),
            "ada@example.com",
        );
        await user.click(form.getByRole("button", { name: "Send Invite" }));

        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(toast).toHaveBeenCalledWith(
            "Admin added successfully",
            "An invitation link has been sent to their email address.",
        );
        expect(names()[0]).toBe("Ada Obi");
        expect(figure("Pending invitations")).toHaveTextContent("2");
        expect(screen.getByRole("row", { name: /Ada Obi/ })).toHaveTextContent(
            "Pending Invitation",
        );
    });

    it("hides Add Admin from a read only admin", () => {
        renderScreen({ email: "viewer@careconnect.test" });
        expect(names()).toHaveLength(6);
        expect(
            screen.queryByRole("button", { name: "Add Admin" }),
        ).not.toBeInTheDocument();
    });

    it("shows the empty state when there are no admins", () => {
        setPlatformAdminsStub([]);
        renderScreen();
        expect(screen.getByText("No admin added yet")).toBeVisible();
        expect(figure("Total users")).toHaveTextContent("0");
        expect(
            screen.getAllByRole("button", { name: "Add Admin" }),
        ).toHaveLength(2);
    });
});
