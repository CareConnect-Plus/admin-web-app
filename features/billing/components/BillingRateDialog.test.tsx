import * as React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import type { RateSaveResult } from "@/features/billing/hooks/useRateActions";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import { TestProviders } from "@/lib/test/TestProviders";
import { seedBillingRates } from "@/mocks/fixtures/billingRates";

import { BillingRateDialog } from "./BillingRateDialog";

// covers: spec 0025 AC-4 and AC-6 (saving, closing and layering)

const makeStore = () => configureStore({ reducer: { auth: authReducer } });
const plan = PLANS_STUB[0];
const current = seedBillingRates()[0];

function Host({
    onSave,
}: {
    onSave: React.ComponentProps<typeof BillingRateDialog>["onSave"];
}) {
    const [open, setOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    return (
        <>
            <h1 ref={titleRef} tabIndex={-1}>
                Page
            </h1>
            <button onClick={() => setOpen(true)}>Open</button>
            <BillingRateDialog
                open={open}
                onOpenChange={setOpen}
                plans={plan}
                current={current}
                onSave={onSave}
                returnFocusTo={titleRef}
            />
        </>
    );
}

async function openFilled(onSave: () => Promise<RateSaveResult>) {
    render(
        <TestProviders store={makeStore()}>
            <Host onSave={onSave} />
        </TestProviders>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = within(await screen.findByRole("dialog"));
    const fee = dialog.getByLabelText("Monthly Fee");
    await user.clear(fee);
    await user.type(fee, "500000");
    await user.click(dialog.getByRole("button", { name: /^Effective Date/ }));
    await user.click(
        await screen.findByRole("button", { name: /next month/i }),
    );
    await user.click(screen.getByRole("button", { name: /\b15 / }));
    return { user, dialog };
}

/** The z number of the closest layered element. jsdom cannot paint layers. */
function layerOf(element: Element) {
    const layered = element.closest('[class*="z-"]');
    return Number(/(?:^|\s)z-(\d+)/.exec(layered?.className ?? "")?.[1]);
}

describe("BillingRateDialog", () => {
    it("cannot be closed or sent twice while it saves, then closes", async () => {
        let finish: (result: RateSaveResult) => void = () => {};
        const onSave = vi.fn(
            () => new Promise<RateSaveResult>(resolve => (finish = resolve)),
        );
        const { user, dialog } = await openFilled(onSave);
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));

        expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
        await user.keyboard("{Escape}");
        await user.type(dialog.getByLabelText("Monthly Fee"), "{Enter}");
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(onSave).toHaveBeenCalledTimes(1);

        finish("saved");
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
    });

    it("stays open with the figures when nothing was saved", async () => {
        const { user, dialog } = await openFilled(async () => "kept");
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );
        await waitFor(() =>
            expect(
                dialog.getByRole("button", { name: "Cancel" }),
            ).toBeEnabled(),
        );
        expect(dialog.getByLabelText("Monthly Fee")).toHaveValue("₦500,000");
    });

    it("ties an error to its box for screen readers", async () => {
        const { user, dialog } = await openFilled(async () => "saved");
        const fee = dialog.getByLabelText("Annual Fee");
        await user.clear(fee);
        await user.tab();
        await waitFor(() => expect(fee).toBeInvalid());
        expect(fee).toHaveAccessibleDescription("Enter the annual fee");
    });

    // covers: AC-11
    it("ties the annual fee hint to its box, and still saves", async () => {
        const onSave = vi.fn(async (): Promise<RateSaveResult> => "saved");
        const { user, dialog } = await openFilled(onSave);
        const annual = dialog.getByLabelText("Annual Fee");
        await user.clear(annual);
        await user.type(annual, "6000000.01");
        expect(annual).toHaveAccessibleDescription(
            "This is more than 12 monthly fees (₦6,000,000).",
        );
        expect(annual).toBeValid();
        await user.click(
            dialog.getByRole("button", { name: "Update Billing Rate" }),
        );
        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    });

    it("returns focus to the button that opened it", async () => {
        const { user } = await openFilled(async () => "saved");
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Open" })).toHaveFocus(),
        );
    });

    // Both once opened behind the dialog, so no date could be picked.
    it("opens the calendar and the tooltip above the dialog", async () => {
        render(
            <TestProviders store={makeStore()}>
                <Host onSave={async () => "saved"} />
            </TestProviders>,
        );
        const user = userEvent.setup();
        await user.click(screen.getByRole("button", { name: "Open" }));
        const popup = await screen.findByRole("dialog");
        const dialogLayer = layerOf(popup);
        expect(dialogLayer).toBeGreaterThan(0);

        await user.hover(
            within(popup).getByRole("button", { name: "Update Billing Rate" }),
        );
        const tooltip = await waitFor(() => {
            const found = document.querySelector(
                '[data-slot="tooltip-content"]',
            );
            expect(found).toHaveTextContent("Change at least one price first");
            return found!;
        });
        expect(layerOf(tooltip)).toBeGreaterThanOrEqual(dialogLayer);

        await user.click(
            within(popup).getByRole("button", { name: /^Effective Date/ }),
        );
        expect(layerOf(await screen.findByRole("grid"))).toBeGreaterThanOrEqual(
            dialogLayer,
        );
    });
});
