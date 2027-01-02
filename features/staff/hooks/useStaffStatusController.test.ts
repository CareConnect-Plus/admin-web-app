import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    todayInLagos,
    useStaffStatusController,
} from "./useStaffStatusController";

// covers: spec 0012 AC-14, AC-15, AC-16

afterEach(() => vi.useRealTimers());

describe("the status form", () => {
    it("uses the Lagos day near midnight", () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        // 00:30 on 3 January in Lagos, still 2 January in UTC.
        vi.setSystemTime(new Date("2027-01-02T23:30:00Z"));
        expect(todayInLagos()).toBe("2027-01-03");
    });

    const mount = (confirmFirst: boolean) => {
        const onSave = vi.fn().mockResolvedValue("saved");
        const { result } = renderHook(() =>
            useStaffStatusController({ confirmFirst, onSave }),
        );
        const fill = (effectiveOn: string) =>
            act(async () => {
                await result.current.formik.setValues({
                    reason: "Resigned",
                    details: "",
                    effectiveOn,
                    notifyStaff: false,
                });
            });
        const submit = () => act(() => result.current.formik.submitForm());
        return { onSave, result, fill, submit };
    };

    it("sends a later date", async () => {
        const { onSave, fill, submit } = mount(false);
        await fill("2099-05-01");
        await submit();
        expect(onSave).toHaveBeenCalledWith({
            reason: "Resigned",
            effectiveOn: "2099-05-01",
            notifyStaff: false,
        });
    });

    it("refuses a day that has passed", async () => {
        const { onSave, result, fill, submit } = mount(false);
        await fill("2020-01-01");
        await submit();
        await waitFor(() =>
            expect(result.current.formik.errors.effectiveOn).toBe(
                "Choose today or a later date",
            ),
        );
        expect(onSave).not.toHaveBeenCalled();
    });

    it("waits for the second step, and sends nothing when it is closed", async () => {
        const { onSave, result, fill, submit } = mount(true);
        await fill("2099-05-01");
        await submit();
        expect(result.current.waiting).not.toBeNull();
        act(() => result.current.stepBack());
        expect(result.current.waiting).toBeNull();
        expect(onSave).not.toHaveBeenCalled();
    });
});
