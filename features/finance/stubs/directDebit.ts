/*
 * Placeholder direct debit mandates and their latest collection. No endpoint
 * serves these yet, so every value is a stub (spec 0010).
 */

import { PATIENTS, type Patient } from "@/features/finance/stubs/people";

export type MandateStatus = "ACTIVE" | "PENDING" | "CANCELLED";
export type CollectionStatus = "SUCCESSFUL" | "FAILED" | "PENDING" | "INVOICED";

export type MandateAudit = { title: string; detail: string; at: string };

export type Mandate = {
    ref: string;
    patient: Patient;
    status: MandateStatus;
    registeredAt: string;
    bank: string;
    accountLast4: string;
    plan: string;
    frequency: string;
    periodStart: string;
    periodEnd: string;
    collectionDate: string;
    amount: number;
    collectionStatus: CollectionStatus;
    lastCollectionAt: string | null;
    /** Set when the latest collection failed. */
    failure: { reason: string; code: string } | null;
    gatewayRef: string | null;
    /** The manual invoice this period moved to, once converted. */
    invoiceRef: string | null;
    nextDebitAt: string | null;
    audit: MandateAudit[];
};

type Seed = [
    ref: string,
    patient: number,
    status: MandateStatus,
    collection: CollectionStatus,
    amount: number,
    bank: string,
    last4: string,
];

const SEEDS: Seed[] = [
    ["DDM-00146", 0, "ACTIVE", "FAILED", 45000, "GTBank", "8172"], // STUB:
    ["DDM-00145", 1, "ACTIVE", "SUCCESSFUL", 60000, "Access Bank", "3304"], // STUB:
    ["DDM-00144", 2, "PENDING", "PENDING", 38000, "Zenith Bank", "5521"], // STUB:
    ["DDM-00143", 3, "ACTIVE", "SUCCESSFUL", 52000, "First Bank", "0917"], // STUB:
    ["DDM-00142", 4, "CANCELLED", "INVOICED", 45000, "UBA", "6640"], // STUB:
    ["DDM-00141", 1, "ACTIVE", "SUCCESSFUL", 30000, "Kuda", "2258"], // STUB:
];

const PERIOD_START = "2026-12-01T00:00:00+01:00"; // STUB:
const PERIOD_END = "2026-12-31T00:00:00+01:00"; // STUB:
const COLLECTION_AT = "2026-12-10T09:00:00+01:00"; // STUB:

function auditFor(
    status: MandateStatus,
    collection: CollectionStatus,
): MandateAudit[] {
    const log: MandateAudit[] = [
        {
            title: "Mandate registered",
            detail: "Bank authorisation received",
            at: "2026-10-28T10:15:00+01:00",
        }, // STUB:
    ];
    if (status === "PENDING") return log;
    log.unshift({
        title: "Mandate activated",
        detail: "Eligible for scheduled runs",
        at: "2026-10-29T08:00:00+01:00",
    }); // STUB:
    if (collection === "SUCCESSFUL") {
        log.unshift({
            title: "Collection successful",
            detail: "Debited by the December run",
            at: COLLECTION_AT,
        }); // STUB:
    }
    if (collection === "FAILED" || collection === "INVOICED") {
        log.unshift({
            title: "Collection failed",
            detail: "Insufficient Funds (Code 51)",
            at: COLLECTION_AT,
        }); // STUB:
    }
    if (collection === "INVOICED") {
        log.unshift(
            {
                title: "Mandate cancelled",
                detail: "Family moved to bank transfer",
                at: "2026-12-11T10:40:00+01:00",
            }, // STUB:
            {
                title: "Moved to manual invoice",
                detail: "INV-2026-0110 created for the balance",
                at: "2026-12-11T10:30:00+01:00",
            }, // STUB:
        );
    }
    return log;
}

export const MANDATES_STUB: Mandate[] = SEEDS.map(
    ([ref, patient, status, collection, amount, bank, last4]) => ({
        ref,
        patient: PATIENTS[patient],
        status,
        registeredAt: "2026-10-28T10:15:00+01:00", // STUB:
        bank,
        accountLast4: last4,
        plan: "Standard Home Care", // STUB:
        frequency: "Monthly", // STUB:
        periodStart: PERIOD_START,
        periodEnd: PERIOD_END,
        collectionDate: COLLECTION_AT,
        amount,
        collectionStatus: collection,
        lastCollectionAt: collection === "PENDING" ? null : COLLECTION_AT,
        failure:
            collection === "FAILED" || collection === "INVOICED"
                ? { reason: "Insufficient Funds", code: "51" } // STUB:
                : null,
        gatewayRef:
            collection === "SUCCESSFUL"
                ? `PSK-${ref.slice(4)}-1210` // STUB:
                : null,
        invoiceRef: collection === "INVOICED" ? "INV-2026-0110" : null, // STUB:
        nextDebitAt:
            status === "CANCELLED" ? null : "2027-01-10T09:00:00+01:00", // STUB:
        audit: auditFor(status, collection),
    }),
);

export const findMandate = (ref: string) =>
    MANDATES_STUB.find(m => m.ref === ref);

/** Masked account, as on the mandate: "GTBank · ••••8172". */
export const formatBank = (m: Pick<Mandate, "bank" | "accountLast4">) =>
    `${m.bank} · ••••${m.accountLast4}`;
