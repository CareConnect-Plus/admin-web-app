import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: nav.push }),
}));

import { authApi } from "@/features/auth/api/authApi";
import { login } from "@/features/auth/reducer/authSlice";
import { CreateRoleScreen } from "@/features/roles/components/CreateRoleScreen";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0007 AC-5 (fields, status hint, modules loading and failure),
// AC-6 (flag rules), AC-7 (at least one permission, focus), AC-8 (payload,
// toast, redirect, error mapping), AC-10 (discard prompt, browser prompt)

const SYS = "/api/v1/admin/sys/roles";

async function signIn() {
    const email = "platform@careconnect.test";
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

function renderScreen() {
    render(
        <TestProviders store={store}>
            <CreateRoleScreen />
        </TestProviders>,
    );
}

const box = (name: string) => screen.getByRole("checkbox", { name });
const save = () => screen.getByRole("button", { name: "Save Role" });

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/Role Name/), "Care Coordinator");
    await user.type(
        screen.getByLabelText(/Role Description/),
        "Runs the carer rota.",
    );
    await user.click(
        await screen.findByRole("checkbox", {
            name: "Tenant Management: Write",
        }),
    );
}

beforeEach(async () => {
    nav.push.mockReset();
    await signIn();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("CreateRoleScreen", () => {
    it("shows the fields, an active status and one row per module", async () => {
        renderScreen();

        expect(
            screen.getByRole("heading", { level: 1, name: "Create New Role" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("switch")).toBeChecked();
        expect(
            screen.getByText("Active - Users can be assigned this role"),
        ).toBeInTheDocument();
        expect(
            await screen.findByRole("checkbox", {
                name: "Support & Escalation: Configure",
            }),
        ).not.toBeChecked();
        expect(screen.getAllByRole("rowheader")).toHaveLength(6);
    });

    it("says Inactive when the status is switched off", async () => {
        const user = userEvent.setup();
        renderScreen();

        await user.click(screen.getByRole("switch"));
        expect(
            screen.getByText("Inactive - Users cannot be assigned this role"),
        ).toBeInTheDocument();
    });

    it("ticks Read with Write or Configure, and clears all three with Read", async () => {
        const user = userEvent.setup();
        renderScreen();

        await user.click(
            await screen.findByRole("checkbox", {
                name: "Platform Monitoring: Configure",
            }),
        );
        expect(box("Platform Monitoring: Read")).toBeChecked();
        expect(box("Platform Monitoring: Write")).not.toBeChecked();

        await user.click(box("Platform Monitoring: Write"));
        await user.click(box("Platform Monitoring: Read"));
        expect(box("Platform Monitoring: Write")).not.toBeChecked();
        expect(box("Platform Monitoring: Configure")).not.toBeChecked();
    });

    it("shows every message and focuses the name on an empty save", async () => {
        const user = userEvent.setup();
        renderScreen();
        await screen.findAllByRole("checkbox");

        await user.click(save());

        expect(await screen.findByText("Enter a role name")).toBeVisible();
        expect(screen.getByText("Enter a role description")).toBeVisible();
        expect(
            screen.getByText(
                "Please select at least one permission before saving.",
            ),
        ).toBeVisible();
        expect(save()).not.toHaveAttribute("aria-disabled");
        await waitFor(() =>
            expect(screen.getByLabelText(/Role Name/)).toHaveFocus(),
        );
    });

    it("focuses the matrix when only the permissions are missing", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.type(screen.getByLabelText(/Role Name/), "Auditor");
        await user.type(screen.getByLabelText(/Role Description/), "Reads.");
        await screen.findAllByRole("checkbox");

        await user.click(save());

        await waitFor(() =>
            expect(box("Tenant Management: Read")).toHaveFocus(),
        );
        expect(
            screen.getByRole("group", { name: "Role permissions" }),
        ).toHaveAccessibleDescription(
            "Please select at least one permission before saving.",
        );
    });

    it("checks the name length after trimming", async () => {
        const user = userEvent.setup();
        renderScreen();

        await user.type(screen.getByLabelText(/Role Name/), "  A  ");
        await user.click(save());
        expect(
            await screen.findByText("Role name must be 2 to 60 characters"),
        ).toBeVisible();
    });

    it("creates the role with only the ticked rows, then goes to the list", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success").mockReturnValue("");
        renderScreen();

        await fillValid(user);
        await user.click(save());

        await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/roles"));
        expect(success).toHaveBeenCalledWith("Role created");
        const created = getMockStore().roles.PLATFORM.find(
            role => role.name === "Care Coordinator",
        );
        expect(created?.status).toBe("ACTIVE");
        expect(
            created?.permissions.filter(p => p.read).map(p => p.module),
        ).toEqual(["TENANT_MANAGEMENT"]);
        expect(created?.permissions[0]).toMatchObject({
            read: true,
            write: true,
            configure: false,
        });
    });

    it("puts a name clash on the Role Name field", async () => {
        const user = userEvent.setup();
        renderScreen();

        await user.type(screen.getByLabelText(/Role Name/), "Operations Admin");
        await user.type(screen.getByLabelText(/Role Description/), "Copy.");
        await user.click(
            await screen.findByRole("checkbox", {
                name: "Tenant Management: Read",
            }),
        );
        await user.click(save());

        expect(
            await screen.findByText("A role with this name already exists."),
        ).toBeVisible();
        expect(nav.push).not.toHaveBeenCalled();
    });

    it("toasts and refetches the modules on INVALID_MODULE", async () => {
        const user = userEvent.setup();
        const error = vi.spyOn(notify, "error").mockReturnValue("");
        let moduleCalls = 0;
        server.use(
            http.get(apiUrl(`${SYS}/modules`), () => {
                moduleCalls += 1;
                return HttpResponse.json([
                    { key: "TENANT_MANAGEMENT", label: "Tenant Management" },
                ]);
            }),
            http.post(apiUrl(SYS), () =>
                HttpResponse.json(
                    { error: "INVALID_MODULE", message: "Unknown module." },
                    { status: 400 },
                ),
            ),
        );
        renderScreen();

        await fillValid(user);
        await user.click(save());

        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Could not create role",
                "Unknown module.",
            ),
        );
        await waitFor(() => expect(moduleCalls).toBe(2));
        expect(error).toHaveBeenCalledTimes(1);
    });

    it("shows Retry when the modules fail and refuses to save", async () => {
        const user = userEvent.setup();
        let posts = 0;
        server.use(
            http.get(apiUrl(`${SYS}/modules`), () =>
                HttpResponse.json(
                    { error: "INTERNAL", message: "Server error" },
                    { status: 500 },
                ),
            ),
            http.post(apiUrl(SYS), () => {
                posts += 1;
                return HttpResponse.json({}, { status: 201 });
            }),
        );
        renderScreen();

        expect(
            await screen.findByRole("button", { name: "Retry" }),
        ).toBeInTheDocument();
        await user.type(screen.getByLabelText(/Role Name/), "Auditor");
        await user.type(screen.getByLabelText(/Role Description/), "Reads.");
        await user.click(save());

        expect(
            await screen.findByText(
                "Wait for the permissions to load before saving.",
            ),
        ).toBeVisible();
        expect(posts).toBe(0);
    });

    it("leaves at once on Cancel with no changes", async () => {
        const user = userEvent.setup();
        renderScreen();

        await user.click(screen.getByRole("button", { name: "Cancel" }));
        expect(nav.push).toHaveBeenCalledWith("/roles");
    });

    it("asks before discarding changes on Cancel", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.type(screen.getByLabelText(/Role Name/), "Draft");

        await user.click(screen.getByRole("button", { name: "Cancel" }));
        const dialog = await screen.findByRole("alertdialog", {
            name: "Discard changes?",
        });
        expect(
            within(dialog).getByText("Your changes to this role will be lost."),
        ).toBeInTheDocument();
        expect(nav.push).not.toHaveBeenCalled();

        await user.click(
            within(dialog).getByRole("button", { name: "Discard" }),
        );
        await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/roles"));
    });

    it("asks before following the breadcrumb with changes", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.type(screen.getByLabelText(/Role Name/), "Draft");

        await user.click(screen.getByRole("link", { name: "Roles" }));
        expect(
            await screen.findByRole("alertdialog", {
                name: "Discard changes?",
            }),
        ).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(nav.push).not.toHaveBeenCalled();
    });

    it("asks the browser before unload only while there are changes", async () => {
        const user = userEvent.setup();
        renderScreen();

        const clean = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(clean);
        expect(clean.defaultPrevented).toBe(false);

        await user.type(screen.getByLabelText(/Role Name/), "Draft");
        const dirty = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(dirty);
        expect(dirty.defaultPrevented).toBe(true);
    });
});
