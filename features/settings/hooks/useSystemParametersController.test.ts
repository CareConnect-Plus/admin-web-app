import type { ValidationError } from "yup";
import { describe, expect, it } from "vitest";

import {
    systemParametersSchema,
    type SystemParametersValues,
} from "@/features/settings/hooks/useSystemParametersController";
import type { SystemParameterName } from "@/features/settings/types";

// covers: spec 0019 AC-3, AC-4 and AC-5 (what each box accepts)

const VALID: SystemParametersValues = {
    superAdminTimeoutMinutes: "30",
    tenantAdminTimeoutMinutes: "60",
    superAdminInviteHours: "24",
    tenantInviteDays: "14",
    gracePeriodDays: "7",
    bleInactivityHours: "12",
    dashboardRefreshMinutes: "1",
    l1EscalationHours: "2",
    l2EscalationHours: "800",
    l3EscalationHours: "900",
};

/** The message on each box, as the form would show it. */
function errorsFor(change: Partial<SystemParametersValues>) {
    try {
        systemParametersSchema.validateSync(
            { ...VALID, ...change },
            { abortEarly: false },
        );
        return {};
    } catch (thrown) {
        return Object.fromEntries(
            (thrown as ValidationError).inner.map(({ path, message }) => [
                path,
                message,
            ]),
        );
    }
}

describe("systemParametersSchema", () => {
    // The ranges are written out from the spec, not read from `LIMITS`.
    it.each<[SystemParameterName, number, number, string]>([
        ["superAdminTimeoutMinutes", 5, 720, "minutes"],
        ["superAdminInviteHours", 1, 720, "hours"],
        ["tenantInviteDays", 1, 30, "days"],
        ["gracePeriodDays", 0, 90, "days"],
        ["bleInactivityHours", 1, 720, "hours"],
        ["dashboardRefreshMinutes", 1, 60, "minutes"],
        ["l1EscalationHours", 1, 720, "hours"],
    ])("AC-4: takes %s from %i to %i only", (name, min, max, unit) => {
        const refused = { [name]: `Enter whole ${unit}, ${min} to ${max}` };
        expect(errorsFor({ [name]: String(min) })).toEqual({});
        expect(errorsFor({ [name]: String(max) })).toEqual({});
        expect(errorsFor({ [name]: String(min - 1) })).toEqual(refused);
        expect(errorsFor({ [name]: String(max + 1) })).toEqual(refused);
    });

    it("AC-4: leaves the top of the tenant timeout, L2 and L3 to the API", () => {
        expect(
            errorsFor({
                tenantAdminTimeoutMinutes: "99999",
                l2EscalationHours: "99998",
                l3EscalationHours: "99999",
            }),
        ).toEqual({});
        expect(errorsFor({ tenantAdminTimeoutMinutes: "0" })).toEqual({
            tenantAdminTimeoutMinutes: "Enter whole minutes, 1 or more",
        });
    });

    it.each(["", " ", "-5", "1.5", "1e1", "+5", "abc"])(
        "AC-4: refuses %j, which is not a whole number",
        value => {
            expect(errorsFor({ tenantInviteDays: value })).toEqual({
                tenantInviteDays: "Enter whole days, 1 to 30",
            });
        },
    );

    it("AC-3: asks for all ten when every box is empty", () => {
        const empty = Object.fromEntries(
            Object.keys(VALID).map(name => [name, ""]),
        );
        expect(Object.keys(errorsFor(empty)).sort()).toEqual(
            Object.keys(VALID).sort(),
        );
    });

    it.each([
        ["equal to", "8", "8"],
        ["shorter than", "9", "8"],
    ])("AC-5: refuses an L2 %s L1, on L2 alone", (_, l1, l2) => {
        expect(
            errorsFor({ l1EscalationHours: l1, l2EscalationHours: l2 }),
        ).toEqual({
            l2EscalationHours: "Enter more hours than the L1 threshold",
        });
    });

    it.each([
        ["equal to", "24", "24"],
        ["shorter than", "25", "24"],
    ])("AC-5: refuses an L3 %s L2, on L3 alone", (_, l2, l3) => {
        expect(
            errorsFor({ l2EscalationHours: l2, l3EscalationHours: l3 }),
        ).toEqual({
            l3EscalationHours: "Enter more hours than the L2 threshold",
        });
    });

    it("AC-5: compares the tiers as numbers, not as text", () => {
        expect(
            errorsFor({
                l1EscalationHours: "9",
                l2EscalationHours: "10",
                l3EscalationHours: "100",
            }),
        ).toEqual({});
    });
});
