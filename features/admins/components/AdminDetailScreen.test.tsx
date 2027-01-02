import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    setAdminsStub,
    TENANT_ADMINS_STUB,
} from "@/features/admins/stubs/admins";
import { login, logout } from "@/features/auth/reducer/authSlice";
import {
    dialog,
    findButton,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { formatDate, toIsoDate } from "@/lib/format";
import { moduleApi } from "@/lib/test/moduleApi";
import { mockAdmin, mockAdminId, MOCK_ROLE_IDS } from "@/mocks/fixtures/admins";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { store } from "@/redux/store";

import { AdminDetailScreen } from "./AdminDetailScreen";

// covers: spec 0028, Figma 4604:139432 (pending), 4636:147562 (active),
// 4636:147863 (menu) and the suspend and deactivate dialogs

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));
const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const api = moduleApi("/admins", "sys");
const PLATFORM = "platform@careconnect.test";
const TENANT = "owner@careconnect.test";
const ACTIVE = mockAdminId(2);
const SUSPENDED = mockAdminId(4);
const PENDING = mockAdminId(5);
const DEACTIVATED = mockAdminId(6);

/** The mock API's record of one admin now. */
function adminNow(id: string) {
    const detail = getMockStore().admins.find(({ admin }) => admin.id === id);
    if (!detail) throw new Error(`No admin ${id}`);
    return detail;
}
const inDays = (days: number) =>
    toIsoDate(new Date(Date.now() + days * 86_400_000));
const plan = (id: string) => {
    adminNow(id).scheduledStatus = {
        status: "DEACTIVATED",
        reason: "Role no longer needed",
        details: null,
        effectiveDate: inDays(3),
        notifyAdmin: false,
        createdByName: "Ada Obi",
        createdAt: "2026-12-30T09:00:00Z",
    };
};

async function renderScreen(adminId: string, email = PLATFORM) {
    // The roles calls read the portal from the app's own store.
    store.dispatch(login(stubAdminUser(email)));
    const user = await renderPatients(<AdminDetailScreen adminId={adminId} />, {
        email,
    });
    await settled();
    return user;
}
type User = Awaited<ReturnType<typeof renderScreen>>;

const button = (name: string) => screen.getByRole("button", { name });
const value = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const buttons = () =>
    screen.queryAllByRole("button").map(b => b.textContent || b.ariaLabel);

async function chooseAction(user: User, name: string) {
    await user.click(button("More actions"));
    await user.click(await screen.findByRole("menuitem", { name }));
}

/** Opens Suspend Admin, and picks a reason and today. */
async function fillSuspend(user: User) {
    await chooseAction(user, "Suspend admin");
    const form = await dialog("Suspend Admin");
    await user.click(form.getByRole("combobox"));
    await user.click(
        await screen.findByRole("option", { name: "Security concern" }),
    );
    await user.click(form.getByRole("button", { name: /Effective Date/ }));
    await user.click(await screen.findByRole("button", { name: /^Today/ }));
    return {
        form,
        send: () =>
            user.click(form.getByRole("button", { name: "Suspend Admin" })),
    };
}

beforeEach(() => {
    setAdminsStub(TENANT_ADMINS_STUB);
    vi.clearAllMocks();
});
afterEach(() => {
    server.events.removeAllListeners();
    store.dispatch(logout());
});

describe("AdminDetailScreen", () => {
    it("shows the account and its access", async () => {
        await renderScreen(ACTIVE);
        expect(
            screen.getByRole("heading", { level: 1, name: "Ifeanyi Okoro" }),
        ).toBeVisible();
        expect(value("Admin ID")).toHaveTextContent("ADM-00003");
        expect(value("Role")).toHaveTextContent("Operations Admin");
        expect(value("Date created")).toHaveTextContent("1 Oct 2026");
        expect(value("Invited by")).toHaveTextContent("Stub Platform Owner");
        expect(value("MFA status")).toHaveTextContent("Enabled");
        expect(value("Last login")).toHaveTextContent("23 Dec 2026");
        expect(value("Active sessions")).toHaveTextContent("1 Session");
    });

    it("offers only what each status allows", async () => {
        await renderScreen(PENDING);
        expect(buttons()).toEqual(["Cancel Invitation", "Resend Invitation"]);
        expect(value("Last login")).toHaveTextContent("Never");
        expect(screen.getByText("Invitation sent")).toBeVisible();
    });

    it("says when an invitation has expired", async () => {
        const { invitation } = adminNow(PENDING);
        if (invitation) invitation.expired = true;
        await renderScreen(PENDING);
        expect(screen.getByText("This invitation has expired")).toBeVisible();
    });

    it("offers nothing on a deactivated admin, or to a read only admin", async () => {
        await renderScreen(DEACTIVATED);
        expect(buttons()).toEqual([]);
        cleanup();
        plan(ACTIVE);
        await renderScreen(ACTIVE, "viewer@careconnect.test");
        expect(screen.getByText(/^Deactivation scheduled/)).toBeVisible();
        expect(buttons()).toEqual([]);
    });

    it("does not let you change your own status", async () => {
        const { id } = stubAdminUser(PLATFORM);
        getMockStore().admins.push(mockAdmin(50, "Stub Owner", { id }));
        await renderScreen(id);
        expect(buttons()).toEqual(["Edit"]);
    });

    it("suspends an admin today, with what the form says", async () => {
        const user = await renderScreen(ACTIVE);
        const bodies: unknown[] = [];
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "POST")
                bodies.push(await request.clone().json());
        });
        const { form, send } = await fillSuspend(user);
        await user.type(
            form.getByLabelText("Additional Details"),
            "Lost phone",
        );
        await user.click(form.getByRole("checkbox"));
        await send();

        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Admin suspended successfully",
                expect.any(String),
            ),
        );
        expect(bodies).toEqual([
            {
                status: "SUSPENDED",
                reason: "Security concern",
                details: "Lost phone",
                effectiveDate: inDays(0),
                notifyAdmin: true,
            },
        ]);
        expect(await screen.findByText("Suspended")).toBeVisible();
        expect(value("Active sessions")).toHaveTextContent("None");
    });

    it("says a later change is scheduled, and lets you cancel it", async () => {
        const user = await renderScreen(ACTIVE);
        const { send } = await fillSuspend(user);
        // The API may still schedule it, whatever was asked.
        server.use(
            http.post("*/sys/admins/:id/status", () => {
                plan(ACTIVE);
                const now = adminNow(ACTIVE);
                if (now.scheduledStatus)
                    now.scheduledStatus.status = "SUSPENDED";
                return HttpResponse.json(now);
            }),
        );
        await send();
        const day = formatDate(inDays(3));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Suspension scheduled",
                `Ifeanyi Okoro keeps their access until ${day}.`,
            ),
        );
        expect(
            await screen.findByText(`Suspension scheduled for ${day}`),
        ).toBeVisible();
        expect(screen.getByText("Active")).toBeVisible();

        await user.click(button("Cancel change"));
        const question = await dialog("Cancel the scheduled suspension?");
        await user.click(
            question.getByRole("button", { name: "Yes, Cancel Change" }),
        );
        await waitFor(() =>
            expect(screen.queryByText(/^Suspension scheduled/)).toBeNull(),
        );
        expect(adminNow(ACTIVE).scheduledStatus).toBeNull();
    });

    it("warns that a new change replaces the planned one", async () => {
        plan(ACTIVE);
        const user = await renderScreen(ACTIVE);
        await chooseAction(user, "Suspend admin");
        const form = await dialog("Suspend Admin");
        expect(
            form.getByText(/replaces the deactivation planned/),
        ).toBeVisible();
    });

    it("sends nothing when someone else changed the status first", async () => {
        const user = await renderScreen(ACTIVE);
        const { send } = await fillSuspend(user);
        adminNow(ACTIVE).admin.status = "DEACTIVATED";
        const saves = api.recordSaves();
        await send();
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "Already changed by someone else",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(await screen.findByText("Deactivated")).toBeVisible();
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("keeps the form and shows why the API refused", async () => {
        const user = await renderScreen(ACTIVE);
        const { form, send } = await fillSuspend(user);
        api.failWith("post", "/:id/status", 400, "INVALID_DATE", "Too early");
        await send();
        expect(await form.findByText("Too early")).toBeVisible();

        api.failWith(
            "post",
            "/:id/status",
            409,
            "LAST_SUPER_ADMIN",
            "The last",
        );
        await send();
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith("The last"),
        );
        expect(form.getByText("Security concern")).toBeVisible();
    });

    it("keeps the additional details to the API's 2000 characters", async () => {
        const user = await renderScreen(ACTIVE);
        await chooseAction(user, "Suspend admin");
        const details = await screen.findByLabelText("Additional Details");
        await user.click(details);
        await user.paste("a".repeat(2001));
        expect(details).toHaveValue("a".repeat(2000));
    });

    it("reactivates a suspended admin", async () => {
        const user = await renderScreen(SUSPENDED);
        await chooseAction(user, "Reactivate admin");
        await user.click(await findButton("Reactivate"));
        expect(await screen.findByText("Active")).toBeVisible();
    });

    it("changes a name and a role, with the email locked", async () => {
        const user = await renderScreen(ACTIVE);
        await user.click(button("Edit"));
        const form = await dialog("Edit Admin");
        expect(
            form.getByRole("button", { name: "Save Changes" }),
        ).toHaveAccessibleDescription("Change the name or the role first");
        expect(form.getByLabelText("Email Address")).toBeDisabled();
        await user.type(form.getByLabelText("Fullname"), " Jr");
        await user.click(form.getByRole("combobox", { name: "Role" }));
        await user.click(
            await screen.findByRole("option", { name: "Support Lead" }),
        );
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await waitFor(() =>
            expect(value("Role")).toHaveTextContent("Support Lead"),
        );
        expect(adminNow(ACTIVE).admin).toMatchObject({
            fullName: "Ifeanyi Okoro Jr",
            roleId: MOCK_ROLE_IDS.supportLead,
        });
    });

    it("keeps an inactive role an admin already holds", async () => {
        const user = await renderScreen(SUSPENDED);
        await user.click(button("Edit"));
        const form = await dialog("Edit Admin");
        expect(form.getByRole("combobox", { name: "Role" })).toHaveTextContent(
            "Support Admin",
        );
    });

    it("asks first when someone else edited the admin, and can reload", async () => {
        const user = await renderScreen(ACTIVE);
        await user.click(button("Edit"));
        const form = await dialog("Edit Admin");
        adminNow(ACTIVE).admin.fullName = "Changed Elsewhere";
        await user.type(form.getByLabelText("Fullname"), " Jr");
        const saves = api.recordSaves();
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        const question = within(await screen.findByRole("alertdialog"));
        expect(saves).toEqual([]);
        await user.click(question.getByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(screen.getByLabelText("Fullname")).toHaveValue(
                "Changed Elsewhere",
            ),
        );
        expect(saves).toEqual([]);
    });

    it("resends an invitation", async () => {
        const user = await renderScreen(PENDING);
        await user.click(button("Resend Invitation"));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Invitation resent",
                expect.any(String),
            ),
        );
    });

    it("says when the invitation was resent but no email went out", async () => {
        const user = await renderScreen(PENDING);
        server.use(
            http.post("*/sys/admins/:id/invitation/resend", () =>
                HttpResponse.json({ emailSent: false }),
            ),
        );
        await user.click(button("Resend Invitation"));
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "No invitation email went out",
                expect.any(String),
            ),
        );
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("cancels an invitation and returns to the list", async () => {
        const user = await renderScreen(PENDING);
        await user.click(button("Cancel Invitation"));
        const question = await dialog("Cancel invitation?");
        await user.click(
            question.getByRole("button", { name: "Cancel Invitation" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/admins"));
        expect(
            getMockStore().admins.some(({ admin }) => admin.id === PENDING),
        ).toBe(false);
    });

    it("does not cancel an invitation they accepted meanwhile", async () => {
        const user = await renderScreen(PENDING);
        await user.click(button("Cancel Invitation"));
        const question = await dialog("Cancel invitation?");
        Object.assign(adminNow(PENDING), { invitation: null });
        adminNow(PENDING).admin.status = "ACTIVE";
        const saves = api.recordSaves();
        await user.click(
            question.getByRole("button", { name: "Cancel Invitation" }),
        );
        await waitFor(() => expect(notify.warning).toHaveBeenCalled());
        expect(saves).toEqual([]);
        expect(push).not.toHaveBeenCalled();
    });

    it("shows the not found page for an unknown admin, or another portal's", async () => {
        await renderScreen(mockAdminId(999));
        expect(await notFoundPage()).toBeVisible();
        cleanup();
        await renderScreen(ACTIVE, TENANT);
        expect(await notFoundPage()).toBeVisible();
        cleanup();
        await renderScreen("stub-tenant-adm-00124");
        expect(await notFoundPage()).toBeVisible();
    });
});

describe("AdminDetailScreen on the tenant portal", () => {
    it("shows a tenant admin their organisation's admin, and changes the role", async () => {
        const user = await renderScreen("stub-tenant-adm-00124", TENANT);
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
            const user = await renderScreen("stub-tenant-adm-00124", TENANT);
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
            expect(notify.success).toHaveBeenCalledWith(
                toastTitle,
                expect.any(String),
            );
            expect(screen.getByText(status)).toBeVisible();
            expect(value("Active sessions")).toHaveTextContent("None");
            expect(buttons()).toEqual(left);
        },
    );

    it("lets a tenant admin cancel an invitation, leaving the platform's alone", async () => {
        const user = await renderScreen("stub-tenant-adm-00122", TENANT);
        await user.click(button("Cancel Invitation"));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel Invitation" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/admins"));
        expect(notify.success).toHaveBeenCalledWith(
            "Invitation cancelled",
            expect.any(String),
        );

        cleanup();
        await renderScreen("stub-tenant-adm-00122", TENANT);
        expect(await notFoundPage()).toBeVisible();
    });
});
