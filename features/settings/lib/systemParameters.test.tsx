import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
    sameParameters,
    saveQuestion,
    withUnit,
} from "@/features/settings/lib/systemParameters";
import type {
    SystemParameters,
    SystemParametersInput,
} from "@/features/settings/types";
import { seedSystemParameters } from "@/mocks/fixtures/systemParameters";

// covers: spec 0019 AC-7 and AC-8 (what the question before a save says)

const now = seedSystemParameters().values;
const TIMEOUT =
    "A shorter session timeout can sign out admins who are idle now.";
const SHORTER = "A shorter grace period can suspend organisations sooner.";
const NONE =
    "With 0 days, organisations get no grace once their subscription ends.";

function ask(
    change: Partial<SystemParametersInput>,
    before: Partial<SystemParameters> = {},
) {
    const input = { ...now, ...change } as SystemParametersInput;
    render(<>{saveQuestion({ ...now, ...before }, input).text}</>);
}

describe("saveQuestion", () => {
    it.each([
        [
            "a shorter super admin timeout",
            { superAdminTimeoutMinutes: 5 },
            {},
            [TIMEOUT],
        ],
        [
            "a shorter tenant admin timeout",
            { tenantAdminTimeoutMinutes: 5 },
            {},
            [TIMEOUT],
        ],
        [
            "both timeouts shorter",
            { superAdminTimeoutMinutes: 5, tenantAdminTimeoutMinutes: 5 },
            {},
            [TIMEOUT],
        ],
        ["a longer timeout", { superAdminTimeoutMinutes: 60 }, {}, []],
        [
            "a timeout with no old value",
            {},
            { superAdminTimeoutMinutes: null },
            [],
        ],
        ["a shorter grace period", { gracePeriodDays: 3 }, {}, [SHORTER]],
        ["a longer grace period", { gracePeriodDays: 30 }, {}, []],
        ["a grace period cut to 0", { gracePeriodDays: 0 }, {}, [NONE]],
        [
            "0 from a missing grace period",
            { gracePeriodDays: 0 },
            { gracePeriodDays: null },
            [NONE],
        ],
        [
            "a grace period already at 0",
            { gracePeriodDays: 0, tenantInviteDays: 20 },
            { gracePeriodDays: 0 },
            [],
        ],
    ] as [
        string,
        Partial<SystemParametersInput>,
        Partial<SystemParameters>,
        string[],
    ][])("warns as it should about %s", (_, change, before, expected) => {
        ask(change, before);
        const shown = [TIMEOUT, SHORTER, NONE].filter(text =>
            screen.queryByText(text),
        );
        expect(shown).toEqual(expected);
    });

    it("names a value the API did not send, and uses the right unit", () => {
        ask({ tenantInviteDays: 1 }, { tenantInviteDays: null });
        expect(screen.getByRole("listitem")).toHaveTextContent(
            "Tenant Invite Expiry: Not provided to 1 day",
        );
    });
});

describe("withUnit", () => {
    it.each([
        ["dashboardRefreshMinutes", 1, "1 minute"],
        ["dashboardRefreshMinutes", 5, "5 minutes"],
        ["gracePeriodDays", 0, "0 days"],
        ["l1EscalationHours", 2, "2 hours"],
        ["l1EscalationHours", null, null],
    ] as const)("AC-2: writes %s of %s as %s", (name, value, expected) => {
        expect(withUnit(name, value)).toBe(expected);
    });
});

describe("sameParameters", () => {
    it("tells a missing value apart from 0", () => {
        expect(sameParameters(now, { ...now })).toBe(true);
        expect(
            sameParameters(
                { ...now, gracePeriodDays: null },
                { ...now, gracePeriodDays: 0 },
            ),
        ).toBe(false);
    });
});
