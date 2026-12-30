import type { RenewalCounts, RenewalRow } from "@/features/renewals/types";

/*
 * STUB: subscription renewals until `GET /sys/renewals/summary` and
 * `GET /sys/renewals` can be used. Shapes follow the wire schemas, and figures
 * and rows follow the Figma (node 4604:117408). Replace this module with the
 * two queries.
 *
 * To see the empty screen (node 4604:117341), point the two STUB exports at
 * the bottom at their EMPTY versions.
 */

const FIGMA_COUNTS: RenewalCounts = {
    active: 89, // STUB:
    expiringSoon: 18, // STUB:
    gracePeriod: 6, // STUB:
    expiredOrSuspended: 4, // STUB:
    notSet: 0, // STUB:
};

const FIGMA_ROWS: RenewalRow[] = [
    // STUB:
    {
        id: "stub-Ten-1005",
        reference: "Ten-1005",
        name: "Lagos HomeCare Specialists",
        planCode: "ENTERPRISE",
        planName: "Enterprise",
        renewalMethod: "AUTO",
        renewalDate: "2027-01-04",
        paymentStatus: "PAID",
        subscriptionStatus: "ACTIVE",
    },
    {
        id: "stub-Ten-1004",
        reference: "Ten-1004",
        name: "Abuja Nursing Group",
        planCode: "PROFESSIONAL",
        planName: "Professional",
        renewalMethod: "MANUAL",
        renewalDate: "2026-12-29",
        paymentStatus: "PENDING",
        subscriptionStatus: "EXPIRING_SOON",
    },
    {
        id: "stub-Ten-1003",
        reference: "Ten-1003",
        name: "HavenCare Services",
        planCode: "STARTER",
        planName: "Starter",
        renewalMethod: "AUTO",
        renewalDate: "2026-12-18",
        paymentStatus: "OVERDUE",
        subscriptionStatus: "GRACE_PERIOD",
    },
    {
        id: "stub-Ten-1002",
        reference: "Ten-1002",
        name: "Bright Care",
        planCode: "LEGACY",
        planName: "Legacy",
        renewalMethod: "MANUAL",
        renewalDate: "2026-12-16",
        paymentStatus: "OVERDUE",
        subscriptionStatus: "SUSPENDED",
    },
    {
        id: "stub-Ten-1001",
        reference: "Ten-1001",
        name: "Grace Specialist Care",
        planCode: "PROFESSIONAL",
        planName: "Professional",
        renewalMethod: "MANUAL",
        renewalDate: "2026-12-12",
        paymentStatus: "OVERDUE",
        subscriptionStatus: "SUSPENDED",
    },
];

export const EMPTY_RENEWAL_COUNTS: RenewalCounts = {
    active: 0, // STUB:
    expiringSoon: 0, // STUB:
    gracePeriod: 0, // STUB:
    expiredOrSuspended: 0, // STUB:
    notSet: 0, // STUB:
};

export const EMPTY_RENEWALS: RenewalRow[] = []; // STUB:

export const RENEWAL_COUNTS_STUB = FIGMA_COUNTS; // STUB: or EMPTY_RENEWAL_COUNTS
export const RENEWALS_STUB = FIGMA_ROWS; // STUB: or EMPTY_RENEWALS
