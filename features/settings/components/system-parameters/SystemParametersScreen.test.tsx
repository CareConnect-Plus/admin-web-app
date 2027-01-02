import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import Link from "next/link";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer, {
    login,
    setPermissions,
} from "@/features/auth/reducer/authSlice";
import { systemParametersKeys } from "@/features/settings/api/systemParametersQueries";
import type { SystemParametersInput } from "@/features/settings/types";
import { setSession } from "@/lib/api/session";
import { notify } from "@/lib/notify";
import { createTestQueryClient, TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { seedSystemParameters } from "@/mocks/fixtures/systemParameters";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

import { SystemParametersScreen } from "./SystemParametersScreen";

// covers: spec 0019, Figma 4604:119799 (no changes) and 4604:119874 (changed)

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

vi.mock("@/lib/notify", () => ({
    notify: { success: vi.fn(), error: vi.fn() },
}));

const ENDPOINT = "*/api/v1/admin/sys/settings/parameters";

beforeEach(() => {
    vi.mocked(notify.success).mockClear();
    vi.mocked(notify.error).mockClear();
});

async function renderAs(email = "platform@careconnect.test") {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    const queryClient = createTestQueryClient();
    render(
        <TestProviders store={store} queryClient={queryClient}>
            {/* Stands in for a sidebar link. */}
            <Link href="/roles">Roles</Link>
            <SystemParametersScreen />
        </TestProviders>,
    );
    return {
        /** The admin's rights change while the page is open. */
        allowOnly: (...permissions: Parameters<typeof setPermissions>[0]) =>
            act(() => void store.dispatch(setPermissions(permissions))),
        refresh: () =>
            act(() =>
                queryClient.invalidateQueries({
                    queryKey: systemParametersKeys.all,
                }),
            ),
    };
}

/** Renders for an admin who may edit, and waits for the form. */
async function openForm() {
    const view = await renderAs();
    await screen.findByRole("form", { name: "System parameters" });
    return view;
}

/** What the server has now. */
const stored = () => getMockStore().systemParameters.values;

/** A colleague saves while the page is open. */
function changeElsewhere(change: Partial<SystemParametersInput>) {
    const store = getMockStore();
    store.systemParameters = {
        ...store.systemParameters,
        values: { ...store.systemParameters.values, ...change },
    };
}

const box = (name: string) => screen.getByRole("textbox", { name });
const save = () => screen.getByRole("button", { name: "Save Changes" });

const question = () =>
    screen.findByRole("alertdialog", { name: "Save these changes?" });
/** Goes on from the question that every save asks. */
const confirm = async () =>
    userEvent.click(
        within(await question()).getByRole("button", { name: "Save changes" }),
    );

async function retype(name: string, value: string) {
    const user = userEvent.setup();
    await user.clear(box(name));
    if (value) await user.type(box(name), value);
}

describe("SystemParametersScreen", () => {
    it("shows the ten parameters, with Save greyed out until one changes", async () => {
        await openForm();

        expect(screen.getAllByRole("textbox")).toHaveLength(10);
        expect(box("Super Admin Session Timeout")).toHaveValue("30");
        expect(
            screen.getByText("142 active admin sessions"),
        ).toBeInTheDocument();
        expect(save()).toHaveAttribute("aria-disabled", "true");
        expect(save()).toHaveAccessibleDescription("No changes yet");

        await retype("Super Admin Session Timeout", "45");
        expect(save()).not.toHaveAttribute("aria-disabled", "true");
    });

    it("puts the saved values back on Cancel", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "30");
        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

        expect(box("Tenant Invite Expiry")).toHaveValue("14");
        expect(save()).toHaveAttribute("aria-disabled", "true");
    });

    it("makes the saved values the new baseline", async () => {
        await openForm();
        await retype("Subscription Expiry Grace Period", "10");
        await userEvent.click(save());
        await confirm();

        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "System parameters updated",
                "The new values take effect within 20 seconds.",
            ),
        );
        await waitFor(() =>
            expect(save()).toHaveAttribute("aria-disabled", "true"),
        );
        expect(box("Subscription Expiry Grace Period")).toHaveValue("10");
        expect(stored()).toEqual({
            ...seedSystemParameters().values,
            gracePeriodDays: 10,
        });
    });

    it.each(["", "0", "1.5", "abc", "61"])(
        "does not save %j, and says what to enter",
        async value => {
            await openForm();
            await retype("Dashboard Refresh Interval", value);
            await userEvent.click(save());

            expect(
                await screen.findByText("Enter whole minutes, 1 to 60"),
            ).toBeInTheDocument();
            expect(box("Dashboard Refresh Interval")).toHaveFocus();
        },
    );

    it.each([
        // Raising a tier to the one above it leaves the upper tier too short.
        { raised: "L1", to: "8", short: "L2" },
        { raised: "L2", to: "24", short: "L3" },
    ])(
        "does not save when $short is not longer than $raised",
        async ({ raised, to, short }) => {
            await openForm();
            await retype(`${raised} Escalation Threshold`, to);
            await userEvent.click(save());

            expect(
                await screen.findByText(
                    `Enter more hours than the ${raised} threshold`,
                ),
            ).toBeInTheDocument();
            expect(box(`${short} Escalation Threshold`)).toHaveFocus();
        },
    );

    // A blur would show the error, which pushes the button away mid click.
    it.each(["Save Changes", "Cancel"])(
        "keeps the field focused while the mouse is down on %s",
        async name => {
            const user = userEvent.setup();
            await openForm();
            const field = box("Tenant Invite Expiry");
            await user.clear(field);

            await user.pointer({
                keys: "[MouseLeft>]",
                target: screen.getByRole("button", { name }),
            });

            expect(field).toHaveFocus();
            expect(field).not.toHaveAttribute("aria-invalid");
        },
    );

    it("asks before leaving with unsaved changes", async () => {
        const user = userEvent.setup();
        push.mockClear();
        await openForm();
        await retype("Tenant Invite Expiry", "30");

        await user.click(screen.getByRole("link", { name: "Roles" }));
        let dialog = await screen.findByRole("alertdialog", {
            name: "Discard changes?",
        });
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel" }),
        );
        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(push).not.toHaveBeenCalled();
        expect(box("Tenant Invite Expiry")).toHaveValue("30");

        await user.click(screen.getByRole("link", { name: "Roles" }));
        dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Discard" }),
        );
        await waitFor(() => expect(push).toHaveBeenCalledWith("/roles"));
    });

    it("shows a reader the values with no controls", async () => {
        await renderAs("auditor@careconnect.test");

        expect(await screen.findByText("30 minutes")).toBeInTheDocument();
        expect(screen.getByText("1 minute")).toBeInTheDocument();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("accepts a grace period of 0 days", async () => {
        await openForm();
        await retype("Subscription Expiry Grace Period", "0");
        await userEvent.click(save());
        await confirm();

        await waitFor(() => expect(stored().gracePeriodDays).toBe(0));
    });

    it("leaves a value the API does not send empty, and asks for it", async () => {
        server.use(
            http.get(ENDPOINT, () =>
                HttpResponse.json({
                    ...seedSystemParameters(),
                    values: {
                        ...seedSystemParameters().values,
                        tenantInviteDays: null,
                    },
                }),
            ),
        );
        await openForm();
        expect(box("Tenant Invite Expiry")).toHaveValue("");

        await retype("L1 Escalation Threshold", "3");
        await userEvent.click(save());
        expect(
            await screen.findByText("Enter whole days, 1 to 30"),
        ).toBeInTheDocument();
    });

    it("sends nothing on Enter with nothing changed", async () => {
        const sent = vi.fn();
        server.use(http.put(ENDPOINT, sent));
        await openForm();
        await userEvent.type(box("Tenant Invite Expiry"), "{Enter}");

        await waitFor(() =>
            expect(save()).not.toHaveAttribute("aria-busy", "true"),
        );
        expect(sent).not.toHaveBeenCalled();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("shows a refresh, but never over what is being typed", async () => {
        const { refresh } = await openForm();
        changeElsewhere({ tenantInviteDays: 20 });
        await refresh();
        await waitFor(() =>
            expect(box("Tenant Invite Expiry")).toHaveValue("20"),
        );
        expect(save()).toHaveAttribute("aria-disabled", "true");

        await retype("Tenant Invite Expiry", "25");
        changeElsewhere({ tenantInviteDays: 10 });
        await refresh();
        expect(box("Tenant Invite Expiry")).toHaveValue("25");
    });

    it("asks when a colleague changed them, then loads theirs", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        changeElsewhere({ gracePeriodDays: 30 });
        await userEvent.click(save());

        const dialog = await screen.findByRole("alertdialog");
        expect(stored().tenantInviteDays).toBe(14);
        await userEvent.click(
            within(dialog).getByRole("button", { name: "Reload" }),
        );

        await waitFor(() =>
            expect(box("Subscription Expiry Grace Period")).toHaveValue("30"),
        );
        expect(box("Tenant Invite Expiry")).toHaveValue("14");
        expect(stored().tenantInviteDays).toBe(14);
    });

    it("replaces a colleague's change only when told to", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        changeElsewhere({ gracePeriodDays: 30 });
        await userEvent.click(save());
        await userEvent.click(
            await screen.findByRole("button", { name: "Save anyway" }),
        );
        // The list is against the newest values, so it names what is put back.
        const list = within(await question()).getAllByRole("listitem");
        expect(list.map(item => item.textContent)).toEqual([
            "Tenant Invite Expiry: 14 days to 25 days",
            "Subscription Expiry Grace Period: 30 days to 7 days",
        ]);
        await confirm();

        await waitFor(() =>
            expect(stored()).toMatchObject({
                tenantInviteDays: 25,
                gracePeriodDays: 7,
            }),
        );
    });

    it("never sends again after a lost answer, and knows its own save", async () => {
        let sends = 0;
        server.use(
            http.put(ENDPOINT, async ({ request }) => {
                sends += 1;
                changeElsewhere(
                    (await request.json()) as SystemParametersInput,
                );
                return HttpResponse.error();
            }),
        );
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        await userEvent.click(save());
        await confirm();
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                "Check the record before trying again.",
            ),
        );
        expect(box("Tenant Invite Expiry")).toHaveValue("25");

        await userEvent.click(save());
        await waitFor(() => expect(notify.success).toHaveBeenCalledOnce());
        expect(sends).toBe(1);
        await waitFor(() =>
            expect(save()).toHaveAttribute("aria-disabled", "true"),
        );
    });

    it("lists every change in page order, and sends nothing until confirmed", async () => {
        await openForm();
        await retype("L3 Escalation Threshold", "48");
        await retype("Dashboard Refresh Interval", "5");
        await userEvent.click(save());

        const dialog = await question();
        expect(dialog).toHaveAccessibleDescription(
            /every organisation within 20 seconds.*Dashboard Refresh Interval: 1 minute to 5 minutes.*L3 Escalation Threshold: 24 hours to 48 hours/,
        );
        expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
        // Focus moves just after the dialog appears.
        await waitFor(() =>
            expect(
                within(dialog).getByRole("button", { name: "Cancel" }),
            ).toHaveFocus(),
        );
        expect(stored()).toEqual(seedSystemParameters().values);

        await confirm();
        await waitFor(() =>
            expect(stored()).toMatchObject({
                dashboardRefreshMinutes: 5,
                l3EscalationHours: 48,
            }),
        );
    });

    it.each(["Cancel", "Close", "Escape"])(
        "sends nothing and keeps what was typed on %s",
        async way => {
            await openForm();
            await retype("Tenant Invite Expiry", "25");
            await userEvent.click(save());
            const dialog = await question();
            if (way === "Escape") await userEvent.keyboard("{Escape}");
            else
                await userEvent.click(
                    within(dialog).getByRole("button", { name: way }),
                );

            await waitFor(() => expect(dialog).not.toBeInTheDocument());
            expect(box("Tenant Invite Expiry")).toHaveValue("25");
            expect(stored().tenantInviteDays).toBe(14);
            expect(notify.success).not.toHaveBeenCalled();
            // It can be saved again straight away.
            await userEvent.click(save());
            expect(await question()).toBeInTheDocument();
        },
    );

    it("asks again when a colleague saves while the question is open", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        await userEvent.click(save());
        await question();
        changeElsewhere({ gracePeriodDays: 30 });
        await confirm();

        const anyway = await screen.findByRole("button", {
            name: "Save anyway",
        });
        expect(stored()).toMatchObject({
            tenantInviteDays: 14,
            gracePeriodDays: 30,
        });
        await userEvent.click(anyway);
        expect(await question()).toHaveTextContent(
            "Subscription Expiry Grace Period: 30 days to 7 days",
        );
        await confirm();
        await waitFor(() =>
            expect(stored()).toMatchObject({
                tenantInviteDays: 25,
                gracePeriodDays: 7,
            }),
        );
    });

    it("sends nothing when the check after confirming fails", async () => {
        const sent = vi.fn();
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        await userEvent.click(save());
        await question();
        server.use(
            http.get(ENDPOINT, () => HttpResponse.json({}, { status: 500 })),
            http.put(ENDPOINT, sent),
        );
        await confirm();

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        expect(box("Tenant Invite Expiry")).toHaveValue("25");
    });

    it("saves nothing when the check before saving fails", async () => {
        const sent = vi.fn();
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        server.use(
            http.get(ENDPOINT, () => HttpResponse.json({}, { status: 500 })),
            http.put(ENDPOINT, sent),
        );
        await userEvent.click(save());

        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).not.toHaveBeenCalled();
        expect(box("Tenant Invite Expiry")).toHaveValue("25");
    });

    it("shows why the server refused the values, and keeps them", async () => {
        const message = "Tenant admin timeout must be between 5 and 720.";
        server.use(
            http.put(ENDPOINT, () =>
                HttpResponse.json(
                    { error: "VALIDATION_ERROR", message },
                    { status: 400 },
                ),
            ),
        );
        await openForm();
        await retype("Tenant Admin Session Timeout", "2");
        await userEvent.click(save());
        await confirm();

        expect(await screen.findByText(message)).toHaveRole("alert");
        expect(box("Tenant Admin Session Timeout")).toHaveValue("2");
    });

    it("offers a retry when the values do not load", async () => {
        server.use(
            http.get(ENDPOINT, () => HttpResponse.json({}, { status: 500 }), {
                once: true,
            }),
        );
        await renderAs();
        await userEvent.click(
            await screen.findByRole("button", { name: /try again|retry/i }),
        );
        expect(
            await screen.findByRole("form", { name: "System parameters" }),
        ).toBeInTheDocument();
    });

    it("hides the values once access is refused", async () => {
        const { refresh } = await openForm();
        server.use(
            http.get(ENDPOINT, () =>
                HttpResponse.json(
                    { error: "PERMISSION_DENIED", message: "No access" },
                    { status: 403 },
                ),
            ),
        );
        await refresh();
        await waitFor(() =>
            expect(screen.queryByRole("textbox")).not.toBeInTheDocument(),
        );
    });

    it("AC-2: shows the five cards, the counts and the default policy", async () => {
        await openForm();

        for (const title of [
            "Security & Session Governance",
            "Onboarding & Invitation Expiry",
            "Subscriptions & Billing",
            "Hardware & Telemetry",
            "Support Ticket Escalation SLAs",
        ])
            expect(
                screen.getByRole("heading", { name: title }),
            ).toBeInTheDocument();
        expect(
            screen.getByText(/18 Super Admin, 124 Tenant Admin/),
        ).toBeInTheDocument();
        expect(screen.getByText(/^Default policy:/)).toHaveTextContent(
            "Default policy: Super Admin links expire after 24 hours; Tenant Admin links expire after 14 days.",
        );
    });

    it("AC-3: opens with ten empty boxes when the API sends no values", async () => {
        server.use(
            http.get(ENDPOINT, () =>
                HttpResponse.json({
                    activeSuperAdminSessions: 1,
                    activeTenantAdminSessions: 0,
                }),
            ),
        );
        await openForm();

        const boxes = screen.getAllByRole("textbox");
        expect(boxes).toHaveLength(10);
        for (const each of boxes) expect(each).toHaveValue("");
        expect(screen.getByText("1 active admin session")).toBeInTheDocument();
    });

    it("AC-3: saves a missing value once it is filled in", async () => {
        const store = getMockStore();
        store.systemParameters = {
            ...store.systemParameters,
            values: { ...stored(), tenantInviteDays: null },
        };
        await openForm();
        await retype("Tenant Invite Expiry", "14");
        await userEvent.click(save());

        expect(
            within(await question()).getByRole("listitem"),
        ).toHaveTextContent("Tenant Invite Expiry: Not provided to 14 days");
        await confirm();
        await waitFor(() => expect(stored().tenantInviteDays).toBe(14));
    });

    it("AC-3: tells a reader which value is not provided", async () => {
        const store = getMockStore();
        store.systemParameters = {
            ...store.systemParameters,
            values: { ...stored(), tenantInviteDays: null },
        };
        await renderAs("auditor@careconnect.test");

        expect(await screen.findAllByText("Not provided")).toHaveLength(1);
    });

    it("AC-4, AC-5: marks every wrong box, and sends and asks nothing", async () => {
        const called = vi.fn();
        await openForm();
        await retype("Dashboard Refresh Interval", "61");
        await retype("L1 Escalation Threshold", "8");
        server.use(http.get(ENDPOINT, called), http.put(ENDPOINT, called));
        await userEvent.click(save());

        await waitFor(() =>
            expect(box("Dashboard Refresh Interval")).toBeInvalid(),
        );
        expect(box("Dashboard Refresh Interval")).toHaveAccessibleDescription(
            /Enter whole minutes, 1 to 60/,
        );
        expect(box("L2 Escalation Threshold")).toBeInvalid();
        expect(box("L2 Escalation Threshold")).toHaveAccessibleDescription(
            /Enter more hours than the L1 threshold/,
        );
        expect(box("L1 Escalation Threshold")).not.toBeInvalid();
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(called).not.toHaveBeenCalled();
    });

    it("AC-6: goes back to the last save on Cancel, not to the first values", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "20");
        await userEvent.click(save());
        await confirm();
        await waitFor(() => expect(notify.success).toHaveBeenCalledOnce());

        await retype("Tenant Invite Expiry", "25");
        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(box("Tenant Invite Expiry")).toHaveValue("20");
    });

    it("AC-7: asks when the form is sent with Enter too", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "25{Enter}");

        expect(await question()).toHaveTextContent(
            "Tenant Invite Expiry: 14 days to 25 days",
        );
        expect(stored().tenantInviteDays).toBe(14);
    });

    it("AC-8: warns against the newest values, not the ones first shown", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        // Putting the grace period back to 7 days now makes it shorter.
        changeElsewhere({ gracePeriodDays: 30 });
        await userEvent.click(save());
        await userEvent.click(
            await screen.findByRole("button", { name: "Save anyway" }),
        );

        expect(await question()).toHaveAccessibleDescription(
            /A shorter grace period can suspend organisations sooner\./,
        );
    });

    it("AC-9: closing the colleague question saves nothing and keeps the text", async () => {
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        changeElsewhere({ gracePeriodDays: 30 });
        await userEvent.click(save());
        const dialog = await screen.findByRole("alertdialog");
        await userEvent.keyboard("{Escape}");

        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(box("Tenant Invite Expiry")).toHaveValue("25");
        expect(stored()).toMatchObject({
            tenantInviteDays: 14,
            gracePeriodDays: 30,
        });
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("AC-9: sends nothing when a colleague saves the same while it asks", async () => {
        const sent = vi.fn();
        server.use(http.put(ENDPOINT, sent));
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        await userEvent.click(save());
        await question();
        changeElsewhere({ tenantInviteDays: 25 });
        await confirm();

        await waitFor(() => expect(notify.success).toHaveBeenCalledOnce());
        expect(sent).not.toHaveBeenCalled();
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).toBeNull();
        await waitFor(() =>
            expect(save()).toHaveAttribute("aria-disabled", "true"),
        );
    });

    it.each([502, 504])(
        "AC-10: treats a %i as a lost answer, and sends once",
        async status => {
            const sent = vi.fn(() => HttpResponse.json({}, { status }));
            server.use(http.put(ENDPOINT, sent));
            await openForm();
            await retype("Tenant Invite Expiry", "25");
            await userEvent.click(save());
            await confirm();

            await waitFor(() =>
                expect(notify.error).toHaveBeenCalledWith(
                    "We could not confirm this was saved.",
                    "Check the record before trying again.",
                ),
            );
            await waitFor(() =>
                expect(save()).not.toHaveAttribute("aria-busy", "true"),
            );
            expect(sent).toHaveBeenCalledOnce();
            expect(box("Tenant Invite Expiry")).toHaveValue("25");
            expect(notify.success).not.toHaveBeenCalled();
        },
    );

    it("AC-11: shows a 422 message, and clears it on the next save", async () => {
        const message = "L3 must be at most 2000.";
        server.use(
            http.put(
                ENDPOINT,
                () =>
                    HttpResponse.json(
                        { error: "VALIDATION_ERROR", message },
                        { status: 422 },
                    ),
                { once: true },
            ),
        );
        await openForm();
        await retype("L3 Escalation Threshold", "9000");
        await userEvent.click(save());
        await confirm();
        expect(await screen.findByText(message)).toHaveRole("alert");

        await retype("L3 Escalation Threshold", "48");
        await userEvent.click(save());
        // An old refusal must not sit behind the new question.
        await question();
        expect(screen.queryByText(message)).not.toBeInTheDocument();
        await confirm();
        await waitFor(() => expect(stored().l3EscalationHours).toBe(48));
    });

    it("AC-12: shows a refresh that came while typing, after Cancel", async () => {
        const { refresh } = await openForm();
        await retype("Tenant Invite Expiry", "25");
        changeElsewhere({ gracePeriodDays: 30 });
        await refresh();
        expect(box("Subscription Expiry Grace Period")).toHaveValue("7");

        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(box("Subscription Expiry Grace Period")).toHaveValue("30"),
        );
        expect(box("Tenant Invite Expiry")).toHaveValue("14");
    });

    it("AC-13: leaves only the values when the right to change them goes", async () => {
        const { allowOnly } = await openForm();
        allowOnly("SYSTEM_CONFIGURATION.read");

        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Save Changes" }),
        ).not.toBeInTheDocument();
        expect(screen.getByText("14 days")).toBeInTheDocument();
    });

    it("AC-13: saves nothing when the server refuses the right to save", async () => {
        const message = "You don't have access to this.";
        server.use(
            http.put(ENDPOINT, () =>
                HttpResponse.json(
                    { error: "PERMISSION_DENIED", message },
                    { status: 403 },
                ),
            ),
        );
        await openForm();
        await retype("Tenant Invite Expiry", "25");
        await userEvent.click(save());
        await confirm();

        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(notify.success).not.toHaveBeenCalled();
        expect(box("Tenant Invite Expiry")).toHaveValue("25");
    });
});
