import type { BadgeTone } from "@/components/ui/badge";
import type { PlatformTenantStatus } from "@/features/dashboard/types";
import { PLAN_FEATURES } from "@/features/plans/features";
import type { Plan } from "@/features/plans/types";
import type { OrganizationType, Tenant } from "@/features/tenants/types";
import { formatNumber, humanizeEnum } from "@/lib/format";

/** Tones follow docs/design.md, as on the dashboard's Tenant Overview. */
export const TENANT_STATUS: Record<
    PlatformTenantStatus,
    { label: string; tone: BadgeTone }
> = {
    ACTIVE: { label: "Active", tone: "success" },
    INACTIVE: { label: "Inactive", tone: "neutral" },
    SUSPENDED: { label: "Suspended", tone: "danger" },
    DEACTIVATED: { label: "Deactivated", tone: "neutral" },
};

export const ORGANIZATION_TYPE: Record<OrganizationType, string> = {
    DOMICILIARY_CARE: "Domiciliary Care",
    NURSING: "Nursing",
    SPECIALIST: "Specialist",
};

/** The label for a row's type, or the text itself when it is not one we know. */
export const organizationTypeLabel = (type: string | null) =>
    type && (ORGANIZATION_TYPE[type as OrganizationType] ?? humanizeEnum(type));

/** ASSUMED: the Figma's list says `.careconnect.ng` and its form `.careconnect.com`. */
export const SUBDOMAIN_SUFFIX = ".careconnect.ng";

/** ASSUMED: the wire's `subdomain` is the first part only. */
export const hostOf = ({ subdomain }: Pick<Tenant, "subdomain">) =>
    subdomain && `${subdomain}${SUBDOMAIN_SUFFIX}`;

export const daysText = (days: number) =>
    `${formatNumber(days)} ${days === 1 ? "day" : "days"}`;

export const hoursText = (hours: number) =>
    `${formatNumber(hours)} ${hours === 1 ? "hr" : "hrs"}`;

/** The name of a feature, or its key tidied when it is not one we know. */
export const featureLabel = (key: string) =>
    PLAN_FEATURES.find(feature => feature.key === key)?.label ??
    humanizeEnum(key);

/** "Includes up to 250 active patients · 100 carers · 4-hour visit cap." */
export function planLimitsText({
    maxPatients,
    maxCarers,
    visitHoursCap,
}: Pick<Plan, "maxPatients" | "maxCarers" | "visitHoursCap">) {
    const patients =
        maxPatients == null
            ? "Includes unlimited active patients"
            : `Includes up to ${formatNumber(maxPatients)} active patients`;
    const carers =
        maxCarers == null
            ? "unlimited carers"
            : `${formatNumber(maxCarers)} carers`;
    const visits =
        visitHoursCap == null
            ? "no visit cap"
            : `${formatNumber(visitHoursCap)}-hour visit cap`;
    return `${patients} · ${carers} · ${visits}.`;
}

/**
 * Today against yesterday as a ratio: 0.042 is 4.2% more. Null when there was
 * nothing yesterday to compare with.
 */
export const visitChange = (today: number, yesterday: number) =>
    yesterday === 0 ? null : (today - yesterday) / yesterday;

/** Why access ends, or a payment note. ASSUMED: the contract gives no limit. */
export const DETAILS_MAX = 500;

/*
 * ASSUMED: every reason below. The Figma shows one of each, and the contract
 * takes any text.
 */
export const EXTENSION_REASONS = [
    "Payment processing delay",
    "Contract renegotiation",
    "Service credit",
    "Other",
] as const;

export const SUSPENSION_REASONS = [
    "Outstanding Subscription Payment",
    "Policy Violation",
    "Security Concern",
    "Requested by Organization",
    "Other",
] as const;

export const DEACTIVATION_TYPES = ["Voluntary", "Involuntary"] as const;

export const DEACTIVATION_REASONS = [
    "Voluntary Closure by Organization",
    "Non-payment",
    "Breach of Terms",
    "Merged with Another Organization",
    "Other",
] as const;
