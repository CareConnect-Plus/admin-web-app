import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Subscription plan domain types, from the `/sys/plans` wire schemas
 * (spec 0022).
 */

/**
 * One plan. A null limit means no limit, and both fees are null until a
 * billing rate is in effect.
 */
export type Plan = Domain<
    Schema<"Plan">,
    | "code"
    | "visitHoursCap"
    | "maxCarers"
    | "maxPatients"
    | "monthlyFee"
    | "annualFee"
    | "updatedAt"
>;

/**
 * What the create and edit form sends. The price is not part of it. A null
 * limit means no limit, and is always sent: the wire type only lets it be left
 * out, though the contract describes null.
 */
export type PlanInput = Input<
    Schema<"PlanInput">,
    {
        visitHoursCap: number | null;
        maxCarers: number | null;
        maxPatients: number | null;
    }
>;

export type PlanStatus = Plan["status"];

/** The figures above the plan cards. Null revenue means it is not known. */
export type PlanCounts = Domain<Schema<"PlanCards">, "monthlyRecurringRevenue">;
