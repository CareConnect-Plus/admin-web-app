import { describe, expect, it } from "vitest";

import { PLANS_STUB } from "@/features/plans/stubs/plans";
import {
    anyLoss,
    featuresOn,
    lossesOf,
    paymentFacts,
    paymentMoved,
    recordClash,
    subscriptionClash,
    subscriptionValues,
    toSubscriptionInput,
    type SubscriptionValues,
    type TenantVersion,
} from "@/features/tenants/safety";
import { featuresOf, seedTenants } from "@/mocks/fixtures/tenants";

// covers: spec 0029 AC-6, AC-13, AC-15, AC-17, the rules behind the dialogs

const PLANS = PLANS_STUB;
const planOf = (code: string) => PLANS.find(plan => plan.code === code)!;

/** "Ten-1005": Enterprise, 1,500 patients and 600 carers, 1,240 and 480 in use. */
function version(
    change: (now: TenantVersion) => void = () => {},
): TenantVersion {
    const { subscription, ...detail } = seedTenants()[0];
    const now = {
        detail,
        subscription: { tenant: detail.tenant, ...subscription },
    };
    change(now);
    return now;
}

const opened = version();
const initial = subscriptionValues(opened);
const save = (
    values: Partial<SubscriptionValues>,
    {
        now = opened,
        plans = PLANS,
    }: { now?: TenantVersion; plans?: typeof PLANS } = {},
) => {
    const all = { ...initial, ...values };
    const input = toSubscriptionInput({ values: all, initial, now, plans })!;
    const losses = lossesOf({
        input,
        now,
        plans,
        patientLimitChanged: all.maxPatients !== initial.maxPatients,
    });
    return { input, losses };
};

describe("clashes", () => {
    it("only sees what the record form sends, and the status", () => {
        const { tenant } = opened.detail;
        expect(recordClash(tenant, { ...tenant, daysLeft: 1 })).toBe("none");
        expect(recordClash(tenant, { ...tenant, contactName: "Ada" })).toBe(
            "ask",
        );
        expect(recordClash(tenant, { ...tenant, status: "DEACTIVATED" })).toBe(
            "reload",
        );
    });

    it("only offers Reload once the plan changed or the tenant ended", () => {
        for (const change of [
            { planCode: "STARTER" },
            { status: "DEACTIVATED" as const },
        ])
            expect(
                subscriptionClash(
                    opened,
                    version(
                        now => void Object.assign(now.detail.tenant, change),
                    ),
                ),
            ).toBe("reload");
    });

    it("asks about dates, limits and switches, not about use", () => {
        const after = (change: (now: TenantVersion) => void) =>
            subscriptionClash(opened, version(change));
        expect(after(now => void (now.detail.usage.activePatients = 9))).toBe(
            "none",
        );
        expect(
            after(now => void (now.detail.tenant.renewalDate = "2099-01-01")),
        ).toBe("ask");
        expect(after(now => void (now.subscription.maxCarers = 5))).toBe("ask");
        expect(
            after(
                now =>
                    void (now.subscription.features = featuresOf("ENTERPRISE", [
                        "EMAR",
                    ])),
            ),
        ).toBe("ask");
    });
});

describe("what a configuration save sends", () => {
    it("keeps the other admin's changes where this one changed nothing", () => {
        const now = version(next => {
            next.detail.tenant.renewalDate = "2027-02-28";
            next.subscription.maxCarers = 550;
            next.subscription.features = featuresOf("ENTERPRISE", ["EMAR"]);
        });
        const { input } = save(
            { maxPatients: "1800", disabledFeatures: ["TRAINING_LMS"] },
            { now },
        );
        expect(input).toMatchObject({
            maxPatients: 1800,
            renewalDate: "2027-02-28",
            maxCarers: 550,
        });
        expect([...input.disabledFeatures!].sort()).toEqual([
            "EMAR",
            "TRAINING_LMS",
        ]);
    });

    it("leaves out a limit that is blank or the plan's own", () => {
        expect(save({ maxPatients: "" }).input.maxPatients).toBeUndefined();
        expect(save({ maxPatients: "2000" }).input.maxPatients).toBeUndefined();
        expect(save({}).input.visitHoursCap).toBeUndefined();
    });

    it("sends the limits as shown when the plan cannot be read", () => {
        expect(save({}, { plans: [] }).input).toMatchObject({
            visitHoursCap: 8,
            maxPatients: 1500,
            maxCarers: 600,
        });
    });

    it("sends a new plan without limits, and only its own switches", () => {
        const { input } = save({
            planCode: "STARTER",
            visitHoursCap: "",
            maxPatients: "",
            disabledFeatures: ["EMAR", "IOT_INTEGRATION"],
        });
        expect(input).toMatchObject({
            planCode: "STARTER",
            disabledFeatures: ["EMAR"],
        });
        expect(input.maxPatients).toBeUndefined();
        expect(input.maxCarers).toBeUndefined();
    });

    it("is nothing while a tenant has no plan", () => {
        const now = version(next => void (next.detail.tenant.planCode = null));
        const values = subscriptionValues(now);
        expect(
            toSubscriptionInput({ values, initial: values, now, plans: PLANS }),
        ).toBeNull();
    });
});

describe("features on another plan", () => {
    it("counts the core features the plans do not list", () => {
        expect(featuresOn(planOf("STARTER"), opened, PLANS).sort()).toEqual([
            "EMAR",
            "PATIENT_MANAGEMENT",
            "SUPPORT",
            "VISIT_MANAGEMENT",
        ]);
    });

    it("knows no core features for a tenant with no plan", () => {
        const now = version(next => void (next.detail.tenant.planCode = null));
        expect(featuresOn(planOf("STARTER"), now, PLANS)).toEqual(["EMAR"]);
    });
});

describe("losses", () => {
    it("lists the features and limits a smaller plan takes away", () => {
        const { losses } = save({
            planCode: "STARTER",
            visitHoursCap: "",
            maxPatients: "",
        });
        expect([...losses.features].sort()).toEqual([
            "ADVANCED_REPORTING",
            "IOT_INTEGRATION",
            "TRAINING_LMS",
        ]);
        expect(losses.limits).toEqual([
            { kind: "patients", limit: 250, inUse: 1240 },
            { kind: "carers", limit: 100, inUse: 480 },
        ]);
    });

    it("says nothing when something is given, or stays above use", () => {
        expect(anyLoss(save({ maxPatients: "1800" }).losses)).toBe(false);
        expect(anyLoss(save({ maxPatients: "1240" }).losses)).toBe(false);
        const now = version(next => {
            next.subscription.features = featuresOf("ENTERPRISE", ["EMAR"]);
        });
        expect(anyLoss(save({}, { now }).losses)).toBe(false);
    });

    it("leaves out a limit that was already under use and goes up", () => {
        const now = version(next => void (next.detail.usage.maxPatients = 900));
        expect(save({ maxPatients: "1000" }, { now }).losses.limits).toEqual(
            [],
        );
    });

    it("treats no limit today as above every limit", () => {
        const now = version(
            next => void (next.detail.usage.maxPatients = null),
        );
        expect(save({ maxPatients: "1000" }, { now }).losses.limits).toEqual([
            { kind: "patients", limit: 1000, inUse: 1240 },
        ]);
    });

    it("reports a patient limit it cannot work out, only when changed", () => {
        expect(
            save({ maxPatients: "" }, { plans: [] }).losses.unknownPatientLimit,
        ).toBe(true);
        expect(anyLoss(save({}, { plans: [] }).losses)).toBe(false);
    });
});

describe("a payment that may have been recorded", () => {
    it("shows in the renewal, the last payment or the newest event", () => {
        const facts = paymentFacts(opened);
        expect(paymentMoved(facts, paymentFacts(version()))).toBe(false);
        for (const change of [
            { renewalDate: "2099-01-01" },
            { lastPaymentOn: "2026-12-31" },
            { newestEventId: "new" },
        ])
            expect(paymentMoved(facts, { ...facts, ...change })).toBe(true);
    });
});
