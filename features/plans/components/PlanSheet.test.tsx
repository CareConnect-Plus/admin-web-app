import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan, PlanInput } from "@/features/plans/types";
import type { SaveResult } from "@/lib/saving";
import { TestProviders } from "@/lib/test/TestProviders";

import { PlanSheet } from "./PlanSheet";

// covers: spec 0022 AC-4 and AC-5 (what is sent, and a save that fails)

const STARTER = PLANS_STUB[2];

function renderSheet(
    onSave: (input: PlanInput) => Promise<SaveResult>,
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
    it("sends trimmed text, numbers and the feature keys, then closes", async () => {
        const onSave = vi.fn(async () => "saved" as const);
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
        const onSave = vi
            .fn<(input: PlanInput) => Promise<SaveResult>>()
            .mockResolvedValueOnce("kept")
            .mockResolvedValueOnce("saved");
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
        let finish: (result: SaveResult) => void = () => {};
        const onSave = vi.fn(
            () => new Promise<SaveResult>(resolve => (finish = resolve)),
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

        finish("saved");
        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });

    it("sends null for every blank limit, without adding any", async () => {
        const onSave = vi.fn(async () => "saved" as const);
        const { user } = renderSheet(onSave, {
            ...STARTER,
            visitHoursCap: null,
            maxCarers: null,
            maxPatients: null,
        });
        for (const label of [
            "Visit Duration Cap",
            "Maximum Active Carers",
            "Maximum Active Patients",
        ]) {
            expect(screen.getByLabelText(label)).toHaveValue("");
            expect(screen.getByLabelText(label)).toHaveAccessibleDescription(
                "Leave blank for no limit.",
            );
        }
        await user.type(name(), " Two");
        await user.click(save());
        await waitFor(() =>
            expect(onSave).toHaveBeenCalledExactlyOnceWith({
                name: "Starter Two",
                visitHoursCap: null,
                maxCarers: null,
                maxPatients: null,
                features: ["EMAR"],
            }),
        );
    });

    it("clears a limit the plan had by sending null (AC-5)", async () => {
        const onSave = vi.fn(async () => "saved" as const);
        const { user } = renderSheet(onSave);
        await user.clear(screen.getByLabelText("Maximum Active Carers"));
        await user.click(save());
        await waitFor(() =>
            expect(onSave).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({ maxCarers: null, maxPatients: 250 }),
            ),
        );
    });

    it.each(["0", "1.5", "-3", "ten"])(
        "refuses %s as a limit, beside its box (AC-4)",
        async value => {
            const onSave = vi.fn(async () => "saved" as const);
            const { user } = renderSheet(onSave);
            const carers = screen.getByLabelText("Maximum Active Carers");
            await user.clear(carers);
            await user.type(carers, value);
            await user.click(save());
            await waitFor(() =>
                expect(carers).toHaveAccessibleDescription(
                    /Enter a whole number, 1 or more/,
                ),
            );
            expect(onSave).not.toHaveBeenCalled();
        },
    );

    it("needs a name that is more than spaces, and stops it at 60 characters (AC-4)", async () => {
        const onSave = vi.fn(async () => "saved" as const);
        const { user } = renderSheet(onSave, null);
        await user.type(name(), "   ");
        const create = screen.getByRole("button", { name: "Create Plan" });
        await user.click(create);
        expect(await screen.findByText("Enter a plan name")).toBeVisible();
        expect(onSave).not.toHaveBeenCalled();

        await user.clear(name());
        await user.type(name(), "x".repeat(61));
        expect(name()).toHaveValue("x".repeat(60));
    });
});
