/*
 * Placeholder carer payouts: each carer's wallet and its latest transfer to
 * their bank. No endpoint serves these yet, so every value is a stub
 * (spec 0010).
 */

export type PayoutStatus = "PROCESSED" | "PENDING" | "FAILED" | "DISPUTED";

export type PayoutActivity = { title: string; at: string };

export type Payout = {
    ref: string;
    carer: { name: string; role: string; staffId: string };
    status: PayoutStatus;
    /** "Weekly · Fridays", "On-demand". */
    schedule: string;
    method: string;
    bank: { name: string; last4: string; accountName: string } | null;
    walletBalance: number;
    /** The transfer amount, after deductions. */
    amount: number;
    deductions: number;
    transferRef: string;
    initiatedAt: string;
    processedAt: string | null;
    failure: { title: string; body: string } | null;
    activity: PayoutActivity[];
};

const INITIATED = "2026-12-10T10:30:00+01:00"; // STUB:
const PROCESSING = "2026-12-10T10:31:00+01:00"; // STUB:
const FINISHED = "2026-12-10T10:32:00+01:00"; // STUB:

type Seed = [
    ref: string,
    name: string,
    role: string,
    staffId: string,
    status: PayoutStatus,
    schedule: string,
    bank: [string, string] | null,
    wallet: number,
    amount: number,
    deductions: number,
];

const SEEDS: Seed[] = [
    [
        "PAY-2026-00128",
        "Sola Akinwale",
        "Senior Carer",
        "STF-00121",
        "PROCESSED",
        "Weekly · Fridays",
        ["Access Bank", "2041"],
        24468.8,
        42500,
        3200,
    ], // STUB:
    [
        "PAY-2026-00127",
        "Daniel Obi",
        "Junior Carer",
        "STF-00122",
        "PENDING",
        "Weekly · Fridays",
        ["GTBank", "8172"],
        15820,
        18400,
        1380,
    ], // STUB:
    [
        "PAY-2026-00126",
        "Sarah Eze",
        "Senior Carer",
        "STF-00124",
        "FAILED",
        "On-demand",
        ["UBA", "5209"],
        12793,
        42500,
        3200,
    ], // STUB:
    [
        "PAY-2026-00125",
        "Mary Adekunle",
        "Care Assistant",
        "STF-00125",
        "PENDING",
        "Monthly",
        null,
        18250,
        18250,
        1370,
    ], // STUB:
    [
        "PAY-2026-00124",
        "Gbemi Olatunde",
        "Registered Nurse",
        "STF-00126",
        "DISPUTED",
        "Weekly · Thursdays",
        ["First Bank", "0384"],
        13351.6,
        13351.6,
        1000,
    ], // STUB:
];

function activityFor(status: PayoutStatus): PayoutActivity[] {
    const log: PayoutActivity[] = [
        { title: "Payout initiated", at: INITIATED },
    ]; // STUB:
    if (status === "PENDING") return log;
    log.push({ title: "Transfer processing", at: PROCESSING }); // STUB:
    if (status === "PROCESSED")
        log.push({ title: "Payout processed successfully", at: FINISHED }); // STUB:
    if (status === "FAILED") log.push({ title: "Payout failed", at: FINISHED }); // STUB:
    if (status === "DISPUTED")
        log.push({ title: "Payout put on hold for dispute", at: FINISHED }); // STUB:
    return log; // Oldest first, as in the Figma activity log.
}

export const PAYOUTS_STUB: Payout[] = SEEDS.map(
    (
        [
            ref,
            name,
            role,
            staffId,
            status,
            schedule,
            bank,
            wallet,
            amount,
            deductions,
        ],
        i,
    ) => ({
        ref,
        carer: { name, role, staffId },
        status,
        schedule,
        method: "Bank Transfer", // STUB:
        bank: bank
            ? { name: bank[0], last4: bank[1], accountName: name }
            : null,
        walletBalance: wallet,
        amount,
        deductions,
        transferRef: `TRF-88392014${5 + i}`, // STUB:
        initiatedAt: INITIATED,
        processedAt:
            status === "PROCESSED" || status === "FAILED" ? PROCESSING : null,
        failure:
            status === "FAILED"
                ? {
                      title: "Payout failed",
                      body: "The bank rejected the transfer because the beneficiary account details could not be validated.", // STUB:
                  }
                : null,
        activity: activityFor(status),
    }),
);

export const findPayout = (ref: string) =>
    PAYOUTS_STUB.find(p => p.ref === ref);
