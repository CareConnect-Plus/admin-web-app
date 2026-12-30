import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { SystemParametersScreen } from "./SystemParametersScreen";

// covers: spec 0019, Figma 4604:119799 (no changes) and 4604:119874 (changed)

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn() } }));

function renderAs(email = "platform@careconnect.test") {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <TestProviders store={store}>
            {/* Stands in for a sidebar link. */}
            <Link href="/roles">Roles</Link>
            <SystemParametersScreen />
        </TestProviders>,
    );
}

const box = (name: string) => screen.getByRole("textbox", { name });
const save = () => screen.getByRole("button", { name: "Save Changes" });

async function retype(name: string, value: string) {
    const user = userEvent.setup();
    await user.clear(box(name));
    if (value) await user.type(box(name), value);
}

describe("SystemParametersScreen", () => {
    it("shows the ten parameters, with Save greyed out until one changes", async () => {
        renderAs();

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
        renderAs();
        await retype("Tenant Invite Expiry", "30");
        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

        expect(box("Tenant Invite Expiry")).toHaveValue("14");
        expect(save()).toHaveAttribute("aria-disabled", "true");
    });

    it("makes the saved values the new baseline", async () => {
        renderAs();
        await retype("Subscription Expiry Grace Period", "10");
        await userEvent.click(save());

        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "System parameters updated",
                "The new values are saved.",
            ),
        );
        await waitFor(() =>
            expect(save()).toHaveAttribute("aria-disabled", "true"),
        );
        expect(box("Subscription Expiry Grace Period")).toHaveValue("10");
    });

    it.each(["", "0", "1.5", "abc"])(
        "does not save %j, and says what to enter",
        async value => {
            renderAs();
            await retype("Dashboard Refresh Interval", value);
            await userEvent.click(save());

            expect(
                await screen.findByText("Enter whole minutes, 1 or more"),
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
            renderAs();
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
            renderAs();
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
        renderAs();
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

    it("shows a reader the values with no controls", () => {
        renderAs("auditor@careconnect.test");

        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByText("30 minutes")).toBeInTheDocument();
        expect(screen.getByText("1 minute")).toBeInTheDocument();
    });
});
