import { describe, expect, expectTypeOf, it } from "vitest";

import type {
    Activity,
    BandRef,
    Bank,
    Certificate,
    Competency,
    Payout,
    StaffCreated,
    StaffDetail,
    StaffRow,
    StaffSummary,
    StaffType,
    StaffTypeSummary,
    StatusChange,
    Wallet,
} from "@/features/staff/types";
import type { components } from "@/lib/api/openapi";
import type { Schema } from "@/lib/api/types";

// covers: spec 0005 AC-6 (wire keys) for Staff Management

type SameKeys<T, Name extends keyof components["schemas"]> = [
    keyof T,
    keyof Schema<Name>,
] extends [keyof Schema<Name>, keyof T]
    ? true
    : false;

describe("staff domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<
            [
                SameKeys<Activity, "Activity">,
                SameKeys<StaffRow, "StaffRow">,
                SameKeys<StatusChange, "StatusChange">,
                SameKeys<StaffDetail, "StaffDetail">,
                SameKeys<StaffSummary, "StaffSummary">,
                SameKeys<StaffCreated, "StaffCreated">,
                SameKeys<Competency, "Competency">,
                SameKeys<Certificate, "Certificate">,
                SameKeys<Payout, "Payout">,
                SameKeys<Bank, "Bank">,
                SameKeys<Wallet, "Wallet">,
                SameKeys<BandRef, "BandRef">,
                SameKeys<StaffType, "StaffType">,
                SameKeys<StaffTypeSummary, "StaffTypeSummary">,
            ][number]
        >().toEqualTypeOf<true>();
        expect(true).toBe(true);
    });
});
