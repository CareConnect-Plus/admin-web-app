import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRecordPaymentController } from "./useRecordPaymentController";

// covers: spec 0029 AC-16 (today is the day in Lagos, never the future)

beforeEach(() => {
    // 00:30 in Lagos on the 2nd, still the 1st in London.
    vi.useFakeTimers({ now: new Date("2027-01-01T23:30:00Z") });
});
afterEach(() => void vi.useRealTimers());

describe("useRecordPaymentController", () => {
    it("starts on the Lagos day, and refuses the day after", async () => {
        const onSave = vi.fn(async () => {});
        const { result } = renderHook(() =>
            useRecordPaymentController({ onSave }),
        );
        expect(result.current.today).toBe("2027-01-02");
        expect(result.current.formik.values.paidOn).toBe("2027-01-02");

        await act(async () => {
            await result.current.formik.setFieldValue("paidOn", "2027-01-03");
        });
        await act(async () => {
            await result.current.formik.submitForm();
        });
        expect(result.current.formik.errors.paidOn).toBe(
            "Choose today or an earlier day",
        );
        expect(onSave).not.toHaveBeenCalled();
    });
});
