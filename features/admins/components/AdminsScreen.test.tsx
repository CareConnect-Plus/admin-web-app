import { configureStore } from "@reduxjs/toolkit";
import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    PLATFORM_ADMINS_STUB,
    TENANT_ADMINS_STUB,
    setAdminsStub,
} from "@/features/admins/stubs/admins";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { AdminsPageScreen } from "./AdminsScreen";

// covers: spec 0028, Figma 4604:139177 (filled), 4604:139122 (empty),
// 4636:147900 (filters) and 4604:140702 (Add Admin). Tenant: 4642:173265,
// 4642:173354 and 4458:42178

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

/** Twelve admins, Person A to Person L; only the last one is suspended. */
const TWELVE = Array.from("ABCDEFGHIJKL", (letter, i) => {
    const base = PLATFORM_ADMINS_STUB[0];
    return {
        ...base,
        admin: {
            ...base.admin,
            id: `stub-page-${i + 1}`,
            fullName: `Person ${letter}`,
            status: i === 11 ? ("SUSPENDED" as const) : ("ACTIVE" as const),
        },
    };
});

const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        // Without the initials of the decorative avatar.
        .map(link => link.textContent?.replace(/^[A-Z]{2}(?=[A-Z])/, ""));
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

beforeEach(() => {
    setAdminsStub("PLATFORM", PLATFORM_ADMINS_STUB);
    setAdminsStub("TENANT", TENANT_ADMINS_STUB);
    toast.mockClear();
});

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

    it("refuses a name over 120 characters", async () => {
        const user = renderScreen();
        await user.click(screen.getByRole("button", { name: "Add Admin" }));
        const name = await screen.findByLabelText("Fullname");
        const error = "Use 120 characters or fewer";

        await user.click(name);
        await user.paste("a".repeat(121));
        await user.tab();
        expect(await screen.findByText(error)).toBeVisible();

        await user.clear(name);
        await user.paste("a".repeat(120));
        await waitFor(() =>
            expect(screen.queryByText(error)).not.toBeInTheDocument(),
        );
        expect(name).toHaveValue("a".repeat(120));
    });

    it("shows ten admins to a page, and a tab starts from page one", async () => {
        setAdminsStub("PLATFORM", TWELVE);
        const user = renderScreen();
        expect(names()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Next" }));
        await waitFor(() => expect(names()).toEqual(["Person K", "Person L"]));
        expect(screen.getByText("Page 2 of 2")).toBeVisible();

        await user.click(screen.getByRole("tab", { name: "Suspended" }));
        await waitFor(() => expect(names()).toEqual(["Person L"]));
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
    });

    it("moves a page that does not exist back to the last one", async () => {
        setAdminsStub("PLATFORM", TWELVE);
        renderScreen({ search: "?page=9" });
        await waitFor(() => expect(names()).toEqual(["Person K", "Person L"]));
    });

    it("hides Add Admin from a read only admin", () => {
        renderScreen({ email: "viewer@careconnect.test" });
        expect(names()).toHaveLength(6);
        expect(
            screen.queryByRole("button", { name: "Add Admin" }),
        ).not.toBeInTheDocument();
    });

    it("shows the empty state when there are no admins", () => {
        setAdminsStub("PLATFORM", []);
        renderScreen();
        expect(screen.getByText("No admin added yet")).toBeVisible();
        expect(figure("Total users")).toHaveTextContent("0");
        expect(
            screen.getAllByRole("button", { name: "Add Admin" }),
        ).toHaveLength(2);
    });
});

describe("AdminsPageScreen on the tenant portal", () => {
    const TENANT = { email: "owner@careconnect.test" };

    it("lists the organisation's own admins, not the platform's", () => {
        renderScreen(TENANT);
        expect(names()).toHaveLength(6);
        const row = screen.getByRole("row", { name: /Gbemi Olatunde/ });
        expect(row).toHaveTextContent("gbemi.olatunde@brightcare.com");
        expect(row).toHaveTextContent("Clinical Manager");
        expect(screen.getByRole("link", { name: "Sarah Eze" })).toHaveAttribute(
            "href",
            "/admins/stub-tenant-adm-00123",
        );
        expect(screen.queryByText(/@careconnect\.com/)).not.toBeInTheDocument();
    });

    it("filters by the five tenant roles", async () => {
        const user = renderScreen(TENANT);
        await user.click(screen.getByRole("button", { name: "Filters" }));
        await screen.findByRole("button", { name: "Apply Filter" });
        const roles = within(screen.getByRole("group", { name: "Roles" }));
        expect(roles.getAllByRole("checkbox")).toHaveLength(5);
        await user.click(
            roles.getByRole("checkbox", { name: "Finance Manager" }),
        );
        await user.click(screen.getByRole("button", { name: "Apply Filter" }));
        await waitFor(() => expect(names()).toEqual(["Sola Akinwale"]));
    });

    it("ignores a platform role in the URL", () => {
        renderScreen({ ...TENANT, search: "?roles=stub-role-platform-owner" });
        expect(names()).toHaveLength(6);
    });

    it("adds an admin to the organisation only", async () => {
        const user = renderScreen(TENANT);
        await user.click(screen.getByRole("button", { name: "Add Admin" }));
        const dialog = await screen.findByRole("dialog", { name: "Add Admin" });
        const form = within(dialog);
        expect(
            form.getByText(/^Add an admin to your organization/),
        ).toBeVisible();
        await user.type(
            form.getByPlaceholderText("Enter full name"),
            "Daniel Ogunleye",
        );
        await user.type(
            form.getByLabelText("Email Address"),
            "daniel@example.com",
        );
        await user.click(form.getByRole("combobox", { name: "Role" }));
        await user.click(
            await screen.findByRole("option", { name: "Finance Manager" }),
        );
        await user.click(form.getByRole("button", { name: "Add Admin" }));

        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(toast).toHaveBeenCalledWith(
            "Admin added successfully",
            "An invitation link has been sent to their email address.",
        );
        const row = screen.getByRole("row", { name: /Daniel Ogunleye/ });
        expect(row).toHaveTextContent("Finance Manager");
        expect(row).toHaveTextContent("Pending Invitation");
        cleanup();
        renderScreen();
        expect(names()).not.toContain("Daniel Ogunleye");
    });

    it("sends an admin without access management nothing to act on", () => {
        renderScreen({ email: "finance@careconnect.test" });
        expect(
            screen.queryByRole("button", { name: "Add Admin" }),
        ).not.toBeInTheDocument();
    });
});
