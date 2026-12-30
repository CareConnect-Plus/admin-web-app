import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { SystemParametersScreen } from "./SystemParametersScreen";

// covers: spec 0019, Figma 4604:119799 (no changes) and 4604:119874 (changed)

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn() } }));

function renderAs(email = "platform@careconnect.test") {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <TestProviders store={store}>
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

    it("keeps the escalation tiers in order, L1 < L2 < L3", async () => {
        renderAs();
        await retype("L2 Escalation Threshold", "24");
        await userEvent.click(save());

        expect(
            await screen.findByText("Enter more hours than the L2 threshold"),
        ).toBeInTheDocument();
        expect(box("L3 Escalation Threshold")).toHaveFocus();
    });

    it("shows a reader the values with no controls", () => {
        renderAs("auditor@careconnect.test");

        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByText("30 minutes")).toBeInTheDocument();
        expect(screen.getByText("1 minute")).toBeInTheDocument();
    });
});
