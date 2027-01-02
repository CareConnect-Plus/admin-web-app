import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    setAdminsStub,
    TENANT_ADMINS_STUB,
} from "@/features/admins/stubs/admins";
import { login, logout } from "@/features/auth/reducer/authSlice";
import {
    dialog,
    findButton,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { moduleApi } from "@/lib/test/moduleApi";
import { mockAdmin, mockAdminId, MOCK_ROLE_IDS } from "@/mocks/fixtures/admins";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { store } from "@/redux/store";

import { AdminsPageScreen } from "./AdminsScreen";

// covers: spec 0028, Figma 4604:139177 (filled), 4604:139122 (empty),
// 4636:147900 (filters) and 4604:140702 (Add Admin). Tenant: 4642:173265,
// 4642:173354 and 4458:42178

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const api = moduleApi("/admins", "sys");

async function renderScreen({
    search = "",
    email = "platform@careconnect.test",
} = {}) {
    // The roles calls read the portal from the app's own store.
    store.dispatch(login(stubAdminUser(email)));
    const user = await renderPatients(<AdminsPageScreen />, { search, email });
    await settled();
    return user;
}

/** Twelve admins, Person A to Person L; only the last one is suspended. */
const twelve = () =>
    Array.from("ABCDEFGHIJKL", (letter, i) =>
        mockAdmin(100 + i, `Person ${letter}`, {
            status: i === 11 ? "SUSPENDED" : "ACTIVE",
        }),
    );

const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        // Without the initials of the decorative avatar.
        .map(link => link.textContent?.replace(/^[A-Z]{2}(?=[A-Z])/, ""));
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

beforeEach(() => {
    setAdminsStub(TENANT_ADMINS_STUB);
    vi.clearAllMocks();
});
afterEach(() => {
    server.events.removeAllListeners();
    store.dispatch(logout());
});

type User = Awaited<ReturnType<typeof renderScreen>>;
/** Opens Add Admin and fills it in, without sending it. */
async function fillIn(user: User, email = "ada@example.com") {
    await user.click(screen.getByRole("button", { name: "Add Admin" }));
    const form = await dialog("Add Admin");
    await user.type(form.getByLabelText("Fullname"), "Ada Obi");
    await user.type(form.getByLabelText("Email Address"), email);
    await user.click(form.getByRole("combobox", { name: "Role" }));
    const role = await screen.findByRole("option", { name: "Support Lead" });
    // Only active roles can be given.
    expect(screen.queryByRole("option", { name: "Support Admin" })).toBeNull();
    await user.click(role);
    return {
        form,
        send: () =>
            user.click(form.getByRole("button", { name: "Send Invite" })),
    };
}

describe("AdminsPageScreen", () => {
    it("shows the figures and the admins, each linking to its page", async () => {
        await renderScreen();
        expect(figure("Total users")).toHaveTextContent("7");
        expect(figure("Active")).toHaveTextContent("4");
        expect(figure("Pending invitations")).toHaveTextContent("1");
        expect(names()).toHaveLength(7);
        expect(
            screen.getByRole("link", { name: "Kemi Balogun" }),
        ).toHaveAttribute("href", `/admins/${mockAdminId(1)}`);
        const row = screen.getByRole("row", { name: /Tobi Adewale/ });
        expect(row).toHaveTextContent("tobi.adewale@careconnect.test");
        expect(row).toHaveTextContent("Support Admin");
        expect(row).toHaveTextContent("25 Nov 2026");
        expect(row).toHaveTextContent("Suspended");
    });

    it("asks the API for the tab's status, and leaves the figures alone", async () => {
        const reads = api.recordReads();
        const user = await renderScreen();
        await user.click(
            screen.getByRole("tab", { name: "Pending Invitation" }),
        );
        await waitFor(() => expect(names()).toEqual(["Ruth Danladi"]));
        expect(reads).toContain("/directory?status=INVITED&page=0&size=10");
        expect(figure("Total users")).toHaveTextContent("7");
    });

    it("sends the date range from the URL, both ends included", async () => {
        const reads = api.recordReads();
        await renderScreen({ search: "?from=2026-11-11&to=2026-11-25" });
        expect(names()).toEqual(["Tobi Adewale", "Halima Bello"]);
        expect(reads).toContain(
            "/directory?addedFrom=2026-11-11&addedTo=2026-11-25&page=0&size=10",
        );
    });

    it("filters by several roles at once, inactive ones too, and clears them", async () => {
        const reads = api.recordReads();
        const user = await renderScreen();
        await user.click(screen.getByRole("button", { name: "Filters" }));
        await findButton("Apply Filter");
        for (const name of ["Operations Admin", "Support Admin"])
            await user.click(screen.getByRole("checkbox", { name }));
        await user.click(screen.getByRole("button", { name: "Apply Filter" }));
        await waitFor(() =>
            expect(names()).toEqual([
                "Nneka Obiora",
                "Tobi Adewale",
                "Ifeanyi Okoro",
            ]),
        );
        const asked = new URLSearchParams(reads.at(-1)?.split("?")[1]);
        expect(asked.getAll("roleIds")).toEqual([
            `${MOCK_ROLE_IDS.operations},${MOCK_ROLE_IDS.supportAdmin}`,
        ]);

        await user.click(
            screen.getByRole("button", { name: /Filters.*1\s*active/ }),
        );
        await user.click(await findButton("Clear"));
        await waitFor(() => expect(names()).toHaveLength(7));
    });

    it("invites an admin, who joins the list as pending", async () => {
        const user = await renderScreen();
        const { send } = await fillIn(user);
        await send();

        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Admin added successfully",
                "An invitation link has been sent to their email address.",
            ),
        );
        await waitFor(() => expect(names()[0]).toBe("Ada Obi"));
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(figure("Pending invitations")).toHaveTextContent("2");
        expect(getMockStore().admins[0].admin).toMatchObject({
            email: "ada@example.com",
            roleId: MOCK_ROLE_IDS.supportLead,
        });
    });

    it("shows an email in use beside its field, and keeps the form", async () => {
        const user = await renderScreen();
        const { form, send } = await fillIn(
            user,
            "Kemi.Balogun@careconnect.test",
        );
        await send();
        expect(
            await form.findByText("An admin already uses this email"),
        ).toBeVisible();
        expect(form.getByLabelText("Fullname")).toHaveValue("Ada Obi");
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("shows a role that was just turned off beside its field", async () => {
        const user = await renderScreen();
        const { form, send } = await fillIn(user);
        api.failWith("post", "/invites", 409, "ROLE_INACTIVE");
        await send();
        expect(await form.findByText(/This role is inactive/)).toBeVisible();
    });

    it("does not claim an invitation whose answer was lost", async () => {
        const user = await renderScreen();
        const { form, send } = await fillIn(user);
        api.loseAnswer("post", "/invites");
        const saves = api.recordSaves();
        await send();
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        expect(saves).toEqual(["POST /invites"]);
        expect(form.getByLabelText("Fullname")).toHaveValue("Ada Obi");
    });

    it("refuses a name over 120 characters", async () => {
        const user = await renderScreen();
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
    });

    it("shows ten admins to a page, and a tab starts from page one", async () => {
        getMockStore().admins = twelve();
        const user = await renderScreen();
        expect(names()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeVisible();

        await user.click(screen.getByRole("button", { name: "Next" }));
        await waitFor(() => expect(names()).toEqual(["Person K", "Person L"]));

        await user.click(screen.getByRole("tab", { name: "Suspended" }));
        await waitFor(() => expect(names()).toEqual(["Person L"]));
        expect(screen.getByText("Page 1 of 1")).toBeVisible();
    });

    it("moves a page that does not exist back to the last one", async () => {
        getMockStore().admins = twelve();
        await renderScreen({ search: "?page=9" });
        await waitFor(() => expect(names()).toEqual(["Person K", "Person L"]));
    });

    it("hides Add Admin from a read only admin", async () => {
        await renderScreen({ email: "viewer@careconnect.test" });
        expect(names()).toHaveLength(7);
        expect(
            screen.queryByRole("button", { name: "Add Admin" }),
        ).not.toBeInTheDocument();
    });

    it("shows the empty state when there are no admins", async () => {
        getMockStore().admins = [];
        await renderScreen();
        expect(screen.getByText("No admin added yet")).toBeVisible();
        expect(figure("Total users")).toHaveTextContent("0");
        expect(
            screen.getAllByRole("button", { name: "Add Admin" }),
        ).toHaveLength(2);
    });

    it("says which part failed, and keeps the other", async () => {
        api.failWith("get", "/summary", 500);
        await renderScreen();
        expect(
            await screen.findByText("Could not load the admin figures"),
        ).toBeVisible();
        expect(names()).toHaveLength(7);
    });

    it("shows nothing once the API refuses access", async () => {
        api.failWith("get", "/directory", 403, "PERMISSION_DENIED");
        await renderScreen();
        expect(screen.queryByRole("table")).toBeNull();
        expect(screen.queryByRole("button", { name: "Add Admin" })).toBeNull();
    });
});

describe("AdminsPageScreen on the tenant portal", () => {
    const TENANT = { email: "owner@careconnect.test" };

    it("lists the organisation's own admins, not the platform's", async () => {
        await renderScreen(TENANT);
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
        const user = await renderScreen(TENANT);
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

    it("ignores a platform role in the URL", async () => {
        await renderScreen({
            ...TENANT,
            search: "?roles=stub-role-platform-owner",
        });
        expect(names()).toHaveLength(6);
    });

    it("adds an admin to the organisation only", async () => {
        const user = await renderScreen(TENANT);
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
        expect(notify.success).toHaveBeenCalledWith(
            "Admin added successfully",
            "An invitation link has been sent to their email address.",
        );
        const row = screen.getByRole("row", { name: /Daniel Ogunleye/ });
        expect(row).toHaveTextContent("Finance Manager");
        expect(row).toHaveTextContent("Pending Invitation");
        cleanup();
        await renderScreen();
        expect(names()).not.toContain("Daniel Ogunleye");
    });

    it("sends an admin without access management nothing to act on", async () => {
        await renderScreen({ email: "finance@careconnect.test" });
        expect(
            screen.queryByRole("button", { name: "Add Admin" }),
        ).not.toBeInTheDocument();
    });
});
