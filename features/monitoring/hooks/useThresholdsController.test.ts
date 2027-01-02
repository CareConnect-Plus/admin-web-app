import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MOCK_THRESHOLDS } from "@/mocks/fixtures/monitoring";

import {
    useThresholdsController,
    type ThresholdsValues,
} from "./useThresholdsController";

// covers: spec 0024 AC-8, only five valid limits are saved

const VALID: ThresholdsValues = {
    maxResponseMs: "300ms",
    minUptimePercent: "99.9%",
    maxFailedJobs: "10",
    maxErrorRatePercent: "1.5%",
    minBleSyncPercent: "94%",
};

/** Submits the form with these values. */
async function submit(change: Partial<ThresholdsValues> = {}) {
    const onSave = vi.fn().mockResolvedValue("saved");
    const { result } = renderHook(() =>
        useThresholdsController({ opened: null, onSave }),
    );
    await act(async () => {
        await result.current.formik.setValues({ ...VALID, ...change });
    });
    await act(() => result.current.formik.submitForm());
    return { onSave, errors: result.current.formik.errors };
}

describe("useThresholdsController", () => {
    it("saves numbers, without their units", async () => {
        const { onSave } = await submit({
            maxResponseMs: " 450 MS ",
            minUptimePercent: "99.95",
        });
        expect(onSave).toHaveBeenCalledExactlyOnceWith({
            maxResponseMs: 450,
            minUptimePercent: 99.95,
            maxFailedJobs: 10,
            maxErrorRatePercent: 1.5,
            minBleSyncPercent: 94,
        });
    });

    it.each([
        ["maxResponseMs", "1"],
        ["maxResponseMs", "2147483647"],
        ["maxFailedJobs", "0"],
        ["minUptimePercent", "0%"],
        ["maxErrorRatePercent", "100%"],
    ] as const)("accepts %s at its edge, %s", async (name, text) => {
        const { onSave } = await submit({ [name]: text });
        expect(onSave).toHaveBeenCalledOnce();
    });

    it.each([
        ["maxResponseMs", "0", "Enter a whole number, 1 or more"],
        ["maxResponseMs", "1.5ms", "Enter a whole number, 1 or more"],
        ["maxResponseMs", "2147483648", "Enter a smaller number"],
        ["maxFailedJobs", "-1", "Enter a whole number, 0 or more"],
        ["maxFailedJobs", " ", "Enter the maximum failed jobs"],
        ["minUptimePercent", "100.1%", "Enter a percentage from 0 to 100"],
        ["maxErrorRatePercent", "lots", "Enter a percentage from 0 to 100"],
        ["minBleSyncPercent", "", "Enter the minimum BLE sync success rate"],
    ] as const)("refuses %s as %j", async (name, text, message) => {
        const { onSave, errors } = await submit({ [name]: text });
        expect(errors).toEqual({ [name]: message });
        expect(onSave).not.toHaveBeenCalled();
    });

    it("starts from the saved limits, with their units", () => {
        const { result } = renderHook(() =>
            useThresholdsController({
                opened: MOCK_THRESHOLDS,
                onSave: vi.fn(),
            }),
        );
        expect(result.current.formik.values).toEqual(VALID);
    });
});
