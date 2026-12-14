import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { login, logout } from "@/features/auth/reducer/authSlice";
import { sessionsApi } from "@/features/sessions/api/sessionsApi";
import { SessionDetailScreen } from "@/features/sessions/components/SessionDetailScreen";
import type { SessionDetail } from "@/features/sessions/types";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { notify } from "@/lib/notify";
import { stubAdminUser, stubMe } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";
import { store } from "@/redux/store";

// covers: spec 0008 AC-10 (breadcrumb, title, description, overview card and
// grid), AC-11 (Terminate only for an active session that is not yours, with
// write), AC-12 (the confirm dialog and its copy), AC-13 (the timeout card,
// the minutes box outside the radio, the footer), AC-14 (Save blocked until
// a change, the range message), AC-15 (the read only card), AC-16 (the ended
// card), AC-17 (not found, 409s, a failed terminate keeps the dialog open),
// AC-18 (permissions hide controls)

const PLATFORM_EMAIL = "platform@careconnect.test";
const VIEWER_EMAIL = "viewer@careconnect.test";
const AUDITOR_EMAIL = "auditor@careconnect.test";
const SYS = "/api/v1/admin/sys/sessions";

async function signInAs(email: string) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    store.dispatch(login(stubAdminUser(email)));
}

async function someoneElsesActiveSession() {
    const page = await sessionsApi.list({
        status: "ACTIVE",
        page: 0,
        size: 10,
    });
    return page.items.find(row => !row.current)!;
}

function renderScreen(sessionId: string) {
    render(
        <TestProviders store={store}>
            <SessionDetailScreen sessionId={sessionId} />
        </TestProviders>,
    );
}

const overview = () =>
    screen.findByRole("region", { name: "Session overview" });

/** The value beside a label in a detail grid. */
function valueOf(label: string) {
    return screen.getByText(label).nextElementSibling?.textContent;
}

let success: ReturnType<typeof vi.spyOn>;
let info: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
    success = vi.spyOn(notify, "success").mockImplementation(() => "");
    info = vi.spyOn(notify, "info").mockImplementation(() => "");
    error = vi.spyOn(notify, "error").mockImplementation(() => "");
    await signInAs(PLATFORM_EMAIL);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    store.dispatch(logout());
});

describe("SessionDetailScreen: the page (AC-10)", () => {
    it("shows the breadcrumb, the title and the description", async () => {
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);

        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Session Details",
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "Review this session's activity, device information and timeout settings.",
            ),
        ).toBeInTheDocument();
        const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
        expect(
            within(crumbs).getByRole("link", { name: "Sessions" }),
        ).toHaveAttribute("href", "/settings/sessions");
        expect(within(crumbs).getByText("Session details")).toBeInTheDocument();
    });

    it("shows the name, email, status and the six grid values", async () => {
        const target = await someoneElsesActiveSession();
        const detail = await sessionsApi.detail(target.sessionId);
        renderScreen(target.sessionId);

        const card = within(await overview());
        expect(
            card.getByRole("heading", {
                level: 2,
                name: detail.user.fullName!,
            }),
        ).toBeInTheDocument();
        expect(card.getByText(detail.user.email)).toBeInTheDocument();
        expect(card.getByText("Active")).toBeInTheDocument();
        expect(valueOf("Role")).toBe(detail.roleName);
        expect(valueOf("Browser & operating system")).toBe(detail.device);
        expect(valueOf("Organization")).toBe("CareConnect");
        expect(valueOf("IP address")).toBe(detail.ipAddress);
        expect(valueOf("Session ID")).toBe(detail.sessionId);
        expect(screen.getByText("Last activity")).toBeInTheDocument();
    });

    it("shows Not recorded for a missing value", async () => {
        const target = await someoneElsesActiveSession();
        const detail = await sessionsApi.detail(target.sessionId);
        server.use(
            http.get(apiUrl(`${SYS}/${target.sessionId}`), () =>
                // `organisationName` is non-nullable in the API; `ipAddress` is not.
                HttpResponse.json({ ...detail, ipAddress: null }),
            ),
        );
        renderScreen(target.sessionId);

        await overview();
        expect(valueOf("IP address")).toBe("Not recorded");
    });

    it("marks your own session This device (AC-4)", async () => {
        renderScreen(stubMe(PLATFORM_EMAIL).sessionId);

        const card = within(await overview());
        expect(card.getByText("This device")).toBeInTheDocument();
    });
});

describe("SessionDetailScreen: Terminate (AC-11, AC-12, AC-18)", () => {
    it("shows Terminate for an active session that is not yours", async () => {
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);

        expect(
            await screen.findByRole("button", { name: "Terminate session" }),
        ).toBeInTheDocument();
    });

    it("hides Terminate on your own session", async () => {
        renderScreen(stubMe(PLATFORM_EMAIL).sessionId);

        await overview();
        expect(
            screen.queryByRole("button", { name: "Terminate session" }),
        ).not.toBeInTheDocument();
    });

    it("hides Terminate from a reader without write (AC-18)", async () => {
        const target = await someoneElsesActiveSession();
        await signInAs(VIEWER_EMAIL);
        renderScreen(target.sessionId);

        await overview();
        expect(
            screen.queryByRole("button", { name: "Terminate session" }),
        ).not.toBeInTheDocument();
    });

    it("hides Terminate and the editable timeout from a write without configure (AC-9)", async () => {
        const target = await someoneElsesActiveSession();
        await signInAs(AUDITOR_EMAIL);
        renderScreen(target.sessionId);

        await overview();
        expect(
            screen.queryByRole("button", { name: "Terminate session" }),
        ).not.toBeInTheDocument();
        const card = within(
            await screen.findByRole("region", {
                name: "Session timeout duration",
            }),
        );
        expect(card.queryByRole("radio")).not.toBeInTheDocument();
        expect(card.queryByRole("spinbutton")).not.toBeInTheDocument();
    });

    it("opens the danger dialog with the exact copy", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);

        await user.click(
            await screen.findByRole("button", { name: "Terminate session" }),
        );

        const dialog = await screen.findByRole("alertdialog");
        expect(
            within(dialog).getByRole("heading", { name: "Terminate session?" }),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByText(
                "Are you sure you want to terminate this user's active session? They will be signed out immediately and will need to log in again.",
            ),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByRole("button", { name: "Cancel" }),
        ).toBeInTheDocument();
        expect(
            within(dialog).getByRole("button", { name: "Terminate session" }),
        ).toBeInTheDocument();
    });

    it("confirming ends the session, shows the ended card and the toast", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);

        await user.click(
            await screen.findByRole("button", { name: "Terminate session" }),
        );
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Terminate session" }),
        );

        expect(
            await screen.findByRole("heading", { name: "Session ended" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Terminate session" }),
        ).not.toBeInTheDocument();
        expect(success).toHaveBeenCalledWith(
            "Session terminated successfully",
            "The user's session has been ended. They will need to sign in again to continue.",
        );
    });

    it("on 409 SESSION_NOT_ACTIVE shows the info toast, closes the dialog and shows the ended view", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);
        await screen.findByRole("button", { name: "Terminate session" });
        // Another admin ends it while this screen still shows it as active.
        await sessionsApi.terminate(target.sessionId);

        await user.click(
            screen.getByRole("button", { name: "Terminate session" }),
        );
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Terminate session" }),
        );

        expect(
            await screen.findByRole("heading", { name: "Session ended" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(info).toHaveBeenCalledWith("This session has already ended.");
    });

    it("on a network failure shows the error toast and keeps the dialog open", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        server.use(
            http.post(apiUrl(`${SYS}/${target.sessionId}/terminate`), () =>
                HttpResponse.error(),
            ),
        );
        renderScreen(target.sessionId);

        await user.click(
            await screen.findByRole("button", { name: "Terminate session" }),
        );
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Terminate session" }),
        );

        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Could not terminate session",
                expect.any(String),
            ),
        );
        expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });
});

describe("SessionDetailScreen: the timeout card (AC-13, AC-14, AC-15)", () => {
    it("shows both radio cards, the Default badge and the footer", async () => {
        const target = await someoneElsesActiveSession();
        const detail = await sessionsApi.detail(target.sessionId);
        renderScreen(target.sessionId);

        const card = within(
            await screen.findByRole("region", {
                name: "Session timeout duration",
            }),
        );
        expect(
            card.getByText(
                "Automatically sign out this session after a period of inactivity.",
            ),
        ).toBeInTheDocument();
        expect(
            card.getByRole("radio", { name: /Platform default/ }),
        ).toBeChecked();
        expect(
            card.getByText(
                `${detail.defaultIdleTimeoutMinutes} minutes of inactivity`,
            ),
        ).toBeInTheDocument();
        expect(card.getByText("Default")).toBeInTheDocument();
        expect(
            card.getByRole("radio", { name: /Override for this session/ }),
        ).not.toBeChecked();
        expect(
            card.getByText(
                new RegExp(
                    `^Current effective timeout: ${detail.idleTimeoutMinutes} minutes`,
                ),
            ),
        ).toBeInTheDocument();
    });

    it("blocks the minutes box under Platform default and frees it under Override", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);

        const box = await screen.findByRole("spinbutton", {
            name: "Minutes of inactivity",
        });
        expect(box).toBeDisabled();

        await user.click(
            screen.getByRole("radio", { name: /Override for this session/ }),
        );

        expect(box).toBeEnabled();
        expect(
            screen.getByRole("radio", { name: /Override for this session/ }),
        ).toBeChecked();
    });

    it("typing in the minutes box never toggles the radio", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);
        await user.click(
            await screen.findByRole("radio", {
                name: /Override for this session/,
            }),
        );
        const box = screen.getByRole("spinbutton", {
            name: "Minutes of inactivity",
        });

        await user.click(box);
        await user.clear(box);
        await user.type(box, "60");

        expect(
            screen.getByRole("radio", { name: /Override for this session/ }),
        ).toBeChecked();
        expect(box).toHaveValue(60);
    });

    it("blocks Save with No changes yet until something changes", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);

        const save = await screen.findByRole("button", {
            name: "Save Changes",
        });
        expect(save).toHaveAttribute("aria-disabled", "true");

        await user.click(
            screen.getByRole("radio", { name: /Override for this session/ }),
        );

        expect(
            screen.getByRole("button", { name: "Save Changes" }),
        ).not.toHaveAttribute("aria-disabled", "true");
    });

    it("shows the range message for 4 on blur", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);
        await user.click(
            await screen.findByRole("radio", {
                name: /Override for this session/,
            }),
        );
        const box = screen.getByRole("spinbutton", {
            name: "Minutes of inactivity",
        });

        await user.clear(box);
        await user.type(box, "4");
        await user.tab();

        expect(
            await screen.findByText(
                "Enter a timeout between 5 and 720 minutes.",
            ),
        ).toBeInTheDocument();
    });

    it("saves 60 and shows the toast", async () => {
        const user = userEvent.setup();
        const target = await someoneElsesActiveSession();
        renderScreen(target.sessionId);
        await user.click(
            await screen.findByRole("radio", {
                name: /Override for this session/,
            }),
        );
        const box = screen.getByRole("spinbutton", {
            name: "Minutes of inactivity",
        });
        await user.clear(box);
        await user.type(box, "60");

        await user.click(screen.getByRole("button", { name: "Save Changes" }));

        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Session timeout updated",
                "This session now signs out after 60 minutes of inactivity.",
            ),
        );
        expect(
            screen.getByRole("button", { name: "Save Changes" }),
        ).toHaveAttribute("aria-disabled", "true");
    });

    it("shows the read only card to a reader, with no controls (AC-15)", async () => {
        const target = await someoneElsesActiveSession();
        const detail = await sessionsApi.detail(target.sessionId);
        await signInAs(VIEWER_EMAIL);
        renderScreen(target.sessionId);

        const card = within(
            await screen.findByRole("region", {
                name: "Session timeout duration",
            }),
        );
        expect(
            card.getByText(
                `Signs out after ${detail.idleTimeoutMinutes} minutes of inactivity`,
            ),
        ).toBeInTheDocument();
        expect(card.getByText("Default")).toBeInTheDocument();
        expect(
            card.getByText(/^Current effective timeout:/),
        ).toBeInTheDocument();
        expect(card.queryByRole("radio")).not.toBeInTheDocument();
        expect(card.queryByRole("spinbutton")).not.toBeInTheDocument();
        expect(
            card.queryByRole("button", { name: "Save Changes" }),
        ).not.toBeInTheDocument();
    });
});

describe("SessionDetailScreen: an ended session (AC-16)", () => {
    async function endedSession(): Promise<SessionDetail> {
        const page = await sessionsApi.list({
            status: "TERMINATED",
            page: 0,
            size: 10,
        });
        return sessionsApi.detail(page.items[0].sessionId);
    }

    it("shows the ended card with Ended at, Reason and Ended by, and no controls", async () => {
        const detail = await endedSession();
        renderScreen(detail.sessionId);

        const card = within(
            await screen.findByRole("region", { name: "Session ended" }),
        );
        expect(card.getByText("Ended at")).toBeInTheDocument();
        expect(card.getByText("Terminated by an admin")).toBeInTheDocument();
        expect(card.getByText(detail.endedBy!)).toBeInTheDocument();
        expect(
            screen.queryByRole("region", { name: "Session timeout duration" }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Terminate session" }),
        ).not.toBeInTheDocument();
    });

    it("leaves out Ended by when the backend has none", async () => {
        const page = await sessionsApi.list({
            status: "EXPIRED",
            page: 0,
            size: 10,
        });
        renderScreen(page.items[0].sessionId);

        const card = within(
            await screen.findByRole("region", { name: "Session ended" }),
        );
        expect(
            card.getByText("Idle or time limit reached"),
        ).toBeInTheDocument();
        expect(card.queryByText("Ended by")).not.toBeInTheDocument();
    });
});

describe("SessionDetailScreen: not found (AC-17)", () => {
    it("shows This session no longer exists with Back to Sessions", async () => {
        renderScreen("SES-NOPE");

        expect(
            await screen.findByText("This session no longer exists"),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Back to Sessions" }),
        ).toHaveAttribute("href", "/settings/sessions");
    });
});
