import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan, PlanInput } from "@/features/plans/types";
import { TestProviders } from "@/lib/test/TestProviders";

import { PlanSheet } from "./PlanSheet";

// covers: spec 0022 AC-4 and AC-5 (what is sent, and a save that fails)

const STARTER = PLANS_STUB[2];

function renderSheet(
    onSave: (input: PlanInput) => Promise<void>,
    plan: Plan | null = STARTER,
) {
    const onOpenChange = vi.fn();
    render(
        <TestProviders
            store={configureStore({ reducer: { auth: authReducer } })}
        >
            <PlanSheet
                open
                onOpenChange={onOpenChange}
                plan={plan}
                onSave={onSave}
            />
        </TestProviders>,
    );
    return { user: userEvent.setup(), onOpenChange };
}

const name = () => screen.getByLabelText("Plan Name");
const save = () => screen.getByRole("button", { name: "Save Changes" });

describe("PlanSheet", () => {
    afterEach(() => vi.restoreAllMocks());

    it("sends trimmed text, numbers and the feature keys, then closes", async () => {
        const onSave = vi.fn(async () => {});
        const { user, onOpenChange } = renderSheet(onSave);

        await user.clear(name());
        await user.type(name(), "  Basic ");
        await user.click(
            screen.getByRole("switch", { name: "Advanced Reporting" }),
        );
        await user.click(save());

        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            name: "Basic",
            visitHoursCap: 4,
            maxCarers: 100,
            maxPatients: 250,
            features: ["EMAR", "ADVANCED_REPORTING"],
        });
    });

    it("stays open with the edits when the save fails, and can retry", async () => {
        // Formik logs the rejection it catches.
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const onSave = vi
            .fn<(input: PlanInput) => Promise<void>>()
            .mockRejectedValueOnce(new Error("offline"))
            .mockResolvedValueOnce();
        const { user, onOpenChange } = renderSheet(onSave);

        await user.type(name(), " Two");
        await user.click(save());
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(save()).not.toHaveAttribute("aria-busy"));
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(name()).toHaveValue("Starter Two");

        await user.click(save());
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(onSave).toHaveBeenCalledTimes(2);
    });

    it("cannot be closed or sent twice while it saves", async () => {
        let finish = () => {};
        const onSave = vi.fn(
            () => new Promise<void>(resolve => (finish = resolve)),
        );
        const { user, onOpenChange } = renderSheet(onSave);

        await user.type(name(), " Two");
        await user.click(save());
        await waitFor(() =>
            expect(save()).toHaveAttribute("aria-busy", "true"),
        );
        await user.click(save());
        await user.keyboard("{Escape}");
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(onSave).toHaveBeenCalledTimes(1);

        finish();
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });

    it("asks for a limit the plan does not have before it saves", async () => {
        const onSave = vi.fn(async () => {});
        const { user } = renderSheet(onSave, { ...STARTER, maxCarers: null });
        await user.type(name(), " Two");
        await user.click(save());
        expect(
            await screen.findByText("Enter the maximum active carers"),
        ).toBeVisible();
        expect(onSave).not.toHaveBeenCalled();
    });
});
