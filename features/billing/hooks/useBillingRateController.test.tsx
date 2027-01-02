import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RateSaveResult } from "@/features/billing/hooks/useRateActions";
import { seedBillingRates } from "@/mocks/fixtures/billingRates";
import { notify } from "@/lib/notify";

import {
    useBillingRateController,
    type BillingRateValues,
} from "./useBillingRateController";

// covers: spec 0025 AC-4 and AC-6 (the rules behind both dialogs)

const CURRENT = seedBillingRates()[0];

const VALID: BillingRateValues = {
    planId: "plan-1",
    monthlyFee: "75000",
    annualFee: "₦810,000",
    overagePerPatient: "650.50",
    overagePerCarer: "0",
    effectiveDate: "2026-12-30",
};

function setup({
    current = null,
    onSave = vi.fn(async (): Promise<RateSaveResult> => "saved"),
}: Partial<Parameters<typeof useBillingRateController>[0]> = {}) {
    const { result } = renderHook(() =>
        useBillingRateController({ planId: null, current, onSave }),
    );
    const submit = async (changes: Partial<BillingRateValues> = {}) => {
        await act(async () => {
            await result.current.formik.setValues({ ...VALID, ...changes });
        });
        await act(async () => {
            await result.current.formik.submitForm().catch(() => {});
        });
    };
    return { result, onSave, submit };
}

describe("useBillingRateController", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        // 00:30 on 30 December in Lagos, still the 29th in UTC.
        vi.setSystemTime("2026-12-29T23:30:00Z");
    });
    afterEach(() => vi.useRealTimers());

    it("sends plain numbers, whatever way the amounts were typed", async () => {
        const { onSave, submit } = setup();
        await submit();
        expect(onSave).toHaveBeenCalledExactlyOnceWith(
            "plan-1",
            {
                monthlyFee: 75000,
                annualFee: 810000,
                overagePerPatient: 650.5,
                overagePerCarer: 0,
                effectiveDate: "2026-12-30",
            },
            expect.any(Function),
        );
    });

    it.each(["-5", "1.234", "1,00", "12,34,567", "5k", "₦", "1e5"])(
        "refuses %s as an amount",
        async monthlyFee => {
            const { result, onSave, submit } = setup();
            await submit({ monthlyFee });
            expect(result.current.formik.errors.monthlyFee).toBe(
                "Enter an amount, such as 2500",
            );
            expect(onSave).not.toHaveBeenCalled();
        },
    );

    it("treats spaces alone as an empty amount", async () => {
        const { result, onSave, submit } = setup();
        await submit({ annualFee: "   " });
        expect(result.current.formik.errors.annualFee).toBe(
            "Enter the annual fee",
        );
        expect(onSave).not.toHaveBeenCalled();
    });

    it("refuses a day that has already passed in Lagos", async () => {
        const { result, onSave, submit } = setup();
        await submit({ effectiveDate: "2026-12-29" });
        expect(result.current.formik.errors.effectiveDate).toBe(
            "Choose today or a later date",
        );
        expect(onSave).not.toHaveBeenCalled();
    });

    it("starts an update from the current figures, with no date", () => {
        const { result } = setup({ current: CURRENT });
        expect(result.current.formik.values).toMatchObject({
            monthlyFee: "₦450,000",
            annualFee: "₦4,860,000",
            overagePerPatient: "₦400",
            overagePerCarer: "₦600",
            effectiveDate: null,
        });
    });

    it("leaves a figure the backend has no value for empty", () => {
        const current = { ...CURRENT, overagePerCarer: null };
        const { result } = setup({ current });
        expect(result.current.formik.values.overagePerCarer).toBe("");
    });

    it("clears the form after a save", async () => {
        const { result, submit } = setup();
        await submit();
        await waitFor(() => expect(result.current.formik.dirty).toBe(false));
    });

    it("keeps what was typed when nothing was saved", async () => {
        const { result, submit } = setup({ onSave: async () => "kept" });
        await submit();
        expect(result.current.formik.values).toEqual(VALID);
        expect(result.current.isLoading).toBe(false);
    });

    it.each([
        ["The effective date must be today or later.", "effectiveDate"],
        ["Annual fee is too high", "annualFee"],
        ["Overage per carer is too high", "overagePerCarer"],
    ] as const)("shows a refusal beside its box: %s", async (refused, box) => {
        const { result, submit } = setup({ onSave: async () => ({ refused }) });
        await submit();
        expect(result.current.formik.errors[box]).toBe(refused);
        expect(result.current.formik.values).toEqual(VALID);
    });

    it("toasts a refusal that names no box", async () => {
        const error = vi.spyOn(notify, "error").mockImplementation(() => "");
        const { submit } = setup({ onSave: async () => ({ refused: "No." }) });
        await submit();
        expect(error).toHaveBeenCalledWith("No.");
        error.mockRestore();
    });

    // covers: AC-6
    it.each([
        [
            "the same amount typed another way",
            { monthlyFee: "450000.00" },
            false,
        ],
        ["a date alone", { effectiveDate: "2026-12-31" }, false],
        ["another amount", { monthlyFee: "450001" }, true],
        ["an empty box", { overagePerCarer: "" }, true],
        ["a wrong amount", { annualFee: "abc" }, true],
    ])("compares an update by its prices: %s", async (_, typed, changed) => {
        const { result } = setup({ current: CURRENT });
        expect(result.current.changed).toBe(false);
        await act(async () => {
            await result.current.formik.setValues(v => ({ ...v, ...typed }));
        });
        expect(result.current.changed).toBe(changed);
    });

    it("counts ₦0 as a change from a price that was never set", async () => {
        const { result } = setup({
            current: { ...CURRENT, overagePerCarer: null },
        });
        await act(async () => {
            await result.current.formik.setFieldValue("overagePerCarer", "0");
        });
        expect(result.current.changed).toBe(true);
    });

    // covers: AC-11
    it.each([
        ["900000", undefined],
        ["900000.01", "This is more than 12 monthly fees (₦900,000)."],
        ["", undefined],
        ["abc", undefined],
    ])("hints at a high annual fee: %s", async (annualFee, hint) => {
        const { result, onSave, submit } = setup();
        await act(async () => {
            await result.current.formik.setValues({ ...VALID, annualFee });
        });
        expect(result.current.annualHint).toBe(hint);
        if (!hint) return;
        await submit({ annualFee });
        expect(onSave).toHaveBeenCalledTimes(1);
    });
});
