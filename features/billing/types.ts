import type { Plan } from "@/features/plans/types";
import type { Domain, Input, IsoDate, Schema } from "@/lib/api/types";

/*
 * Billing rate domain types, from the `/sys/billing-rates` wire schemas
 * (spec 0025).
 */

/** One version of a plan's fees. */
export type PlanRate = Domain<
    Schema<"PlanRate">,
    | "planId"
    | "planName"
    | "monthlyFee"
    | "annualFee"
    | "overagePerPatient"
    | "overagePerCarer"
    | "effectiveDate"
    | "updatedByName"
    | "updatedAt"
>;

export type RateStatus = PlanRate["status"];

/** The figures above the rates table. */
export type RateCounts = Domain<Schema<"RateCards">>;

/** A plan with its current rate, the change waiting (if any) and every version. */
export type RateDetail = Domain<
    Schema<"RateDetail">,
    never,
    {
        plan: Plan; // ASSUMED: always sent, though the contract marks it optional
        current: PlanRate | null;
        scheduled: PlanRate | null;
        /** In no promised order: sort with `newestFirst`. */
        history: PlanRate[];
    }
>;

/** What the form sends. The Figma asks for every figure and a date. */
export type RateInput = Required<Input<Schema<"RateInput">>> & {
    effectiveDate: IsoDate;
};
