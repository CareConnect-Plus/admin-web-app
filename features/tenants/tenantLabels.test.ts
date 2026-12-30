import { describe, expect, it } from "vitest";

import { earliestRenewal } from "@/features/tenants/components/TenantDialogs";
import { localPhone } from "@/features/tenants/hooks/useTenantFormController";

import {
    hostOf,
    organizationTypeLabel,
    planLimitsText,
    visitChange,
} from "./tenantLabels";

// covers: spec 0029 (derived text, phone numbers and dates)

describe("tenant labels", () => {
    it("builds the address, or nothing without a subdomain", () => {
        expect(hostOf({ subdomain: "bright-care" })).toBe(
            "bright-care.careconnect.ng",
        );
        expect(hostOf({ subdomain: null })).toBeNull();
    });

    it("names a type it knows, and tidies one it does not", () => {
        expect(organizationTypeLabel("DOMICILIARY_CARE")).toBe(
            "Domiciliary Care",
        );
        expect(organizationTypeLabel("RESIDENTIAL")).toBe("Residential");
        expect(organizationTypeLabel(null)).toBeNull();
    });

    it("says what a plan allows, with and without limits", () => {
        expect(
            planLimitsText({
                maxPatients: 1000,
                maxCarers: 400,
                visitHoursCap: 6,
            }),
        ).toBe(
            "Includes up to 1,000 active patients · 400 carers · 6-hour visit cap.",
        );
        expect(
            planLimitsText({
                maxPatients: null,
                maxCarers: null,
                visitHoursCap: null,
            }),
        ).toBe(
            "Includes unlimited active patients · unlimited carers · no visit cap.",
        );
    });

    it("compares visits with yesterday, and not with nothing", () => {
        expect(visitChange(1120, 1075)).toBeCloseTo(0.042, 3);
        expect(visitChange(90, 100)).toBeCloseTo(-0.1);
        expect(visitChange(5, 0)).toBeNull();
    });
});

describe("localPhone", () => {
    it.each([
        ["801 234 5678", "8012345678"],
        ["0801 234 5678", "8012345678"],
        ["+234 706 789 0123", "7067890123"],
        ["+234 0706 789 0123", "7067890123"],
        ["12345", "12345"],
    ])("reads %s", (typed, digits) => {
        expect(localPhone(typed)).toBe(digits);
    });
});

describe("earliestRenewal", () => {
    it("is the day after the renewal, or tomorrow once that has passed", () => {
        expect(earliestRenewal("2027-01-31", "2026-12-30")).toBe("2027-02-01");
        expect(earliestRenewal("2026-12-05", "2026-12-30")).toBe("2026-12-31");
    });
});
