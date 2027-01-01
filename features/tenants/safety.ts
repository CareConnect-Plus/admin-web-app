import type { Plan } from "@/features/plans/types";
import type {
    Subscription,
    SubscriptionInput,
    Tenant,
    TenantDetail,
    TenantFeature,
} from "@/features/tenants/types";
import type { Clash } from "@/hooks/useClash";

/*
 * Checks that run just before a save that can hurt a tenant (spec 0029 AC-13 to
 * AC-17). They are a safety net: only the server can close the gap between the
 * check and the save.
 */

/** Both reads of one tenant, taken together. */
export type TenantVersion = {
    detail: TenantDetail;
    subscription: Subscription;
};

const same = <T>(a: T, b: T, keys: readonly (keyof T)[]) =>
    keys.every(key => (a[key] ?? null) === (b[key] ?? null));

const RECORD_FIELDS = [
    "name",
    "organizationType",
    "subdomain",
    "contactName",
    "contactEmail",
    "contactPhone",
    "status",
] as const satisfies readonly (keyof Tenant)[];

/** Edit Tenant Record. A deactivated tenant can no longer be saved. */
export function recordClash(opened: Tenant, now: Tenant): Clash {
    if (now.status === "DEACTIVATED") return "reload";
    return same(opened, now, RECORD_FIELDS) ? "none" : "ask";
}

/** Keys of the plan's features that are switched off for this tenant. */
export const switchedOff = (features: readonly TenantFeature[]) =>
    features.flatMap(({ key, planIncludes, tenantEnabled }) =>
        key && planIncludes && !tenantEnabled ? [key] : [],
    );

const sameKeys = (a: readonly string[], b: readonly string[]) =>
    [...a].sort().join() === [...b].sort().join();

/** Subscription Configuration. What was typed was meant for the opened plan. */
export function subscriptionClash(
    opened: TenantVersion,
    now: TenantVersion,
): Clash {
    const before = opened.detail.tenant;
    const tenant = now.detail.tenant;
    if (
        tenant.status === "DEACTIVATED" ||
        (tenant.planCode ?? null) !== (before.planCode ?? null)
    )
        return "reload";
    const unchanged =
        same(before, tenant, [
            "startDate",
            "renewalDate",
            "renewalMethod",
            "billingCycle",
            "status",
        ]) &&
        same(opened.subscription, now.subscription, [
            "visitHoursCap",
            "maxPatients",
            "maxCarers",
        ]) &&
        sameKeys(
            switchedOff(opened.subscription.features),
            switchedOff(now.subscription.features),
        );
    return unchanged ? "none" : "ask";
}

/**
 * The features `plan` would give this tenant. On the tenant's own plan the API
 * says so itself. For another, it is that plan's list plus the core features:
 * those the tenant has through its plan today without the plan listing them.
 * ASSUMED: a plan's `features` can leave core features out.
 */
export function featuresOn(
    plan: Plan | undefined,
    { detail: { tenant }, subscription }: TenantVersion,
    plans: readonly Plan[],
): string[] {
    const included = subscription.features.flatMap(({ key, planIncludes }) =>
        key && planIncludes ? [key] : [],
    );
    if (!plan || plan.code === tenant.planCode) return included;
    const current = plans.find(({ code }) => code && code === tenant.planCode);
    const core = current
        ? included.filter(key => !current.features.includes(key))
        : [];
    return [...new Set([...core, ...plan.features])];
}

export type SubscriptionValues = {
    planCode: string | null;
    /** Blank uses the plan's limit. */
    visitHoursCap: string;
    maxPatients: string;
    startDate: string | null;
    renewalDate: string | null;
    /** Features switched off. May hold some the chosen plan does not have. */
    disabledFeatures: string[];
};

/** The API may also leave a limit out. */
const toText = (value: number | null | undefined) =>
    value == null ? "" : String(value);

export const subscriptionValues = ({
    detail: { tenant },
    subscription,
}: TenantVersion): SubscriptionValues => ({
    planCode: tenant.planCode ?? null,
    visitHoursCap: toText(subscription.visitHoursCap),
    maxPatients: toText(subscription.maxPatients),
    startDate: tenant.startDate ?? null,
    renewalDate: tenant.renewalDate ?? null,
    disabledFeatures: switchedOff(subscription.features),
});

/**
 * What saving sends: this admin's changes, and everything else as it is `now`.
 * Null while a plan or a date is missing.
 */
export function toSubscriptionInput({
    values,
    initial,
    now,
    plans,
}: {
    values: SubscriptionValues;
    /** What the form opened with, to tell what this admin changed. */
    initial: SubscriptionValues;
    now: TenantVersion;
    plans: readonly Plan[];
}): SubscriptionInput | null {
    const fresh = subscriptionValues(now);
    const { tenant } = now.detail;
    const replanned = values.planCode !== initial.planCode;
    const planCode = replanned ? values.planCode : fresh.planCode;
    const startDate =
        values.startDate === initial.startDate
            ? fresh.startDate
            : values.startDate;
    const renewalDate =
        values.renewalDate === initial.renewalDate
            ? fresh.renewalDate
            : values.renewalDate;
    if (!planCode || !startDate || !renewalDate) return null;

    const plan = plans.find(({ code }) => code === planCode);
    /** Left out when blank or the plan's own, so the limit follows the plan. */
    const limit = (
        name: "visitHoursCap" | "maxPatients",
    ): number | undefined => {
        const untouched = !replanned && values[name] === initial[name];
        const text = (untouched ? fresh : values)[name].trim();
        const number = text ? Number(text) : undefined;
        return plan && plan[name] === number ? undefined : number;
    };
    const { maxCarers } = now.subscription;

    const included = featuresOn(plan, now, plans);
    // A switch this admin moved is theirs. The rest stay as they are now.
    const off = included.filter(key => {
        const mine = values.disabledFeatures.includes(key);
        const moved = mine !== initial.disabledFeatures.includes(key);
        return moved ? mine : fresh.disabledFeatures.includes(key);
    });

    return {
        planCode,
        visitHoursCap: limit("visitHoursCap"),
        maxPatients: limit("maxPatients"),
        // Not on the form: what is set stays, unless the plan changes.
        maxCarers:
            replanned || maxCarers == null || maxCarers === plan?.maxCarers
                ? undefined
                : maxCarers,
        startDate,
        renewalDate,
        renewalMethod: tenant.renewalMethod ?? undefined,
        billingCycle: tenant.billingCycle ?? undefined,
        disabledFeatures: off,
    };
}

export type Losses = {
    /** Keys of the features the tenant has now and would not have. */
    features: string[];
    /** Limits that would end up under what is in use. */
    limits: { kind: "patients" | "carers"; limit: number; inUse: number }[];
    /** The patient limit changes to one that cannot be worked out. */
    unknownPatientLimit: boolean;
};

/** What saving `input` would take away from the tenant as it is `now`. */
export function lossesOf({
    input,
    now,
    plans,
    patientLimitChanged,
}: {
    input: SubscriptionInput;
    now: TenantVersion;
    plans: readonly Plan[];
    patientLimitChanged: boolean;
}): Losses {
    const plan = plans.find(({ code }) => code === input.planCode);
    const after = new Set(featuresOn(plan, now, plans));
    for (const key of input.disabledFeatures ?? []) after.delete(key);

    const { usage } = now.detail;
    const limits: Losses["limits"] = [];
    const compare = (
        kind: "patients" | "carers",
        // ASSUMED: `usage` holds the limits in force. None means no limit.
        before: number | null | undefined,
        next: number | null | undefined,
        inUse: number,
    ) => {
        if (next != null && next < inUse && next < (before ?? Infinity))
            limits.push({ kind, limit: next, inUse });
    };
    compare(
        "patients",
        usage.maxPatients,
        input.maxPatients ?? plan?.maxPatients,
        usage.activePatients,
    );
    compare(
        "carers",
        usage.maxCarers,
        input.maxCarers ?? plan?.maxCarers,
        usage.activeCarers,
    );

    return {
        features: now.subscription.features.flatMap(({ key, available }) =>
            key && available && !after.has(key) ? [key] : [],
        ),
        limits,
        unknownPatientLimit:
            patientLimitChanged && input.maxPatients === undefined && !plan,
    };
}

export const anyLoss = ({ features, limits, unknownPatientLimit }: Losses) =>
    features.length > 0 || limits.length > 0 || unknownPatientLimit;

/** What the Record Payment dialog shows, and compares before it sends. */
export type PaymentFacts = {
    renewalDate: string | null;
    lastPaymentOn: string | null;
    billingCycle: Tenant["billingCycle"];
    newestEventId: string | null;
    deactivated: boolean;
};

export const paymentFacts = ({
    detail: { tenant },
    subscription,
}: TenantVersion): PaymentFacts => ({
    renewalDate: tenant.renewalDate ?? null,
    lastPaymentOn: tenant.lastPaymentOn ?? null,
    billingCycle: tenant.billingCycle ?? null,
    newestEventId: subscription.events.at(0)?.id ?? null,
    deactivated: tenant.status === "DEACTIVATED",
});

/** A payment may have been recorded between these two reads. */
export const paymentMoved = (before: PaymentFacts, now: PaymentFacts) =>
    !same(before, now, ["renewalDate", "lastPaymentOn", "newestEventId"]);
