/*
 * Placeholder figures for Financial Reporting (spec 0010). Every value is a
 * stub until the reporting endpoints exist: the API will return each report's
 * rows, totals and daily series for the chosen period and patient.
 */

import { PATIENTS, STAFF_PEOPLE } from "@/features/finance/stubs/people";

export type ReportType = "revenue" | "earnings" | "collection";
export type ReportPeriod = "weekly" | "monthly" | "quarterly";

export const REPORT_PERIODS: { value: ReportPeriod; label: string }[] = [
    { value: "weekly", label: "Weekly" },
    { value: "monthly", label: "Monthly" },
    { value: "quarterly", label: "Quarterly" },
];

export type ReportPatient = { id: string; name: string; code: string };

/** The patients the filter offers. The last has no records, to show the empty state. */
export const REPORT_PATIENTS: ReportPatient[] = [
    ...PATIENTS.map(({ id, name, code }) => ({ id, name, code })), // STUB:
    { id: "p-123", name: "Chidi Nwankwo", code: "PC-000123" }, // STUB:
    { id: "p-122", name: "Halima Bello", code: "PC-000122" }, // STUB:
    { id: "p-121", name: "Emeka Obi", code: "PC-000121" }, // STUB:
    { id: "p-120", name: "Funke Adebayo", code: "PC-000120" }, // STUB:
    { id: "p-119", name: "Yusuf Danjuma", code: "PC-000119" }, // STUB:
    { id: "p-118", name: "Tunde Bakare", code: "PC-000118" }, // STUB:
];

const patient = (id: string) =>
    REPORT_PATIENTS.find(p => p.id === id) as ReportPatient;

export type RevenueStatus =
    | "FULLY_COLLECTED"
    | "PARTIAL_RETRY"
    | "PARTIAL_SCHEDULED"
    | "MANUAL_INVOICE";

export type RevenueRow = {
    patient: ReportPatient;
    invoices: number;
    invoiced: number;
    collected: number;
    status: RevenueStatus;
};

/** Monthly figures per patient; other periods scale them (see `scale`). */
const REVENUE_ROWS: (Omit<RevenueRow, "patient"> & { patientId: string })[] = [
    {
        patientId: "p-128",
        invoices: 2,
        invoiced: 280000,
        collected: 280000,
        status: "FULLY_COLLECTED",
    }, // STUB:
    {
        patientId: "p-127",
        invoices: 2,
        invoiced: 240500,
        collected: 202500,
        status: "PARTIAL_RETRY",
    }, // STUB:
    {
        patientId: "p-126",
        invoices: 1,
        invoiced: 210000,
        collected: 180000,
        status: "PARTIAL_RETRY",
    }, // STUB:
    {
        patientId: "p-125",
        invoices: 2,
        invoiced: 265000,
        collected: 220000,
        status: "MANUAL_INVOICE",
    }, // STUB:
    {
        patientId: "p-124",
        invoices: 2,
        invoiced: 250000,
        collected: 212500,
        status: "PARTIAL_SCHEDULED",
    }, // STUB:
    {
        patientId: "p-123",
        invoices: 1,
        invoiced: 120000,
        collected: 120000,
        status: "FULLY_COLLECTED",
    }, // STUB:
    {
        patientId: "p-122",
        invoices: 2,
        invoiced: 196000,
        collected: 168000,
        status: "PARTIAL_RETRY",
    }, // STUB:
    {
        patientId: "p-121",
        invoices: 1,
        invoiced: 98000,
        collected: 98000,
        status: "FULLY_COLLECTED",
    }, // STUB:
    {
        patientId: "p-120",
        invoices: 2,
        invoiced: 184000,
        collected: 150000,
        status: "MANUAL_INVOICE",
    }, // STUB:
    {
        patientId: "p-119",
        invoices: 1,
        invoiced: 112000,
        collected: 98000,
        status: "PARTIAL_SCHEDULED",
    }, // STUB:
];

export type PayoutState = "PAID" | "PENDING" | "ON_HOLD";

export type EarningsRow = {
    carer: { name: string; role: string; avatarUrl: string | null };
    visits: number;
    hours: number;
    gross: number;
    deductions: number;
    status: PayoutState;
    /** The patients this carer visited, for the patient filter. */
    patientIds: string[];
};

const carer = (name: string) => {
    const person = STAFF_PEOPLE.find(p => p.name === name);
    return person ?? { name, role: "Junior Carer", avatarUrl: null };
};

const EARNINGS_ROWS: EarningsRow[] = [
    {
        carer: carer("Sarah Eze"),
        visits: 28,
        hours: 56,
        gross: 196000,
        deductions: 13720,
        status: "PAID",
        patientIds: ["p-128", "p-126"],
    }, // STUB:
    {
        carer: carer("Esther Taiwo"),
        visits: 24,
        hours: 48,
        gross: 144000,
        deductions: 10080,
        status: "PAID",
        patientIds: ["p-127", "p-122"],
    }, // STUB:
    {
        carer: carer("Sola Akinwale"),
        visits: 22,
        hours: 44,
        gross: 154000,
        deductions: 10780,
        status: "PENDING",
        patientIds: ["p-125", "p-121"],
    }, // STUB:
    {
        carer: carer("Gbemi Olatunde"),
        visits: 20,
        hours: 40,
        gross: 96000,
        deductions: 6720,
        status: "ON_HOLD",
        patientIds: ["p-124"],
    }, // STUB:
    {
        carer: carer("Nneka Obiora"),
        visits: 19,
        hours: 38,
        gross: 114000,
        deductions: 7980,
        status: "PAID",
        patientIds: ["p-128", "p-120"],
    }, // STUB:
    {
        carer: carer("Ifeanyi Okafor"),
        visits: 16,
        hours: 32,
        gross: 80000,
        deductions: 5600,
        status: "PENDING",
        patientIds: ["p-119", "p-123"],
    }, // STUB:
    {
        carer: carer("Kemi Adeleke"),
        visits: 14,
        hours: 28,
        gross: 84000,
        deductions: 5880,
        status: "PAID",
        patientIds: ["p-126", "p-122"],
    }, // STUB:
];

export type FailureReason =
    "INSUFFICIENT_FUNDS" | "MANDATE_CANCELLED" | "ACCOUNT_RESTRICTED";

export const FAILURE_REASON_LABEL: Record<FailureReason, string> = {
    INSUFFICIENT_FUNDS: "Insufficient Funds (Code 51)",
    MANDATE_CANCELLED: "Mandate Cancelled Mid-Period",
    ACCOUNT_RESTRICTED: "Account Restricted / Bank Timeout",
};

export type CollectionRow = {
    patient: ReportPatient;
    mandateRef: string;
    attempts: number;
    successfulAttempts: number;
    successful: number;
    failed: number;
    reason: FailureReason | null;
};

const COLLECTION_ROWS: (Omit<CollectionRow, "patient"> & {
    patientId: string;
})[] = [
    {
        patientId: "p-128",
        mandateRef: "DDM-00146",
        attempts: 4,
        successfulAttempts: 4,
        successful: 280000,
        failed: 0,
        reason: null,
    }, // STUB:
    {
        patientId: "p-127",
        mandateRef: "DDM-00152",
        attempts: 4,
        successfulAttempts: 3,
        successful: 202500,
        failed: 42500,
        reason: "INSUFFICIENT_FUNDS",
    }, // STUB:
    {
        patientId: "p-126",
        mandateRef: "DDM-00161",
        attempts: 3,
        successfulAttempts: 2,
        successful: 180000,
        failed: 30000,
        reason: "ACCOUNT_RESTRICTED",
    }, // STUB:
    {
        patientId: "p-125",
        mandateRef: "DDM-00168",
        attempts: 3,
        successfulAttempts: 2,
        successful: 220000,
        failed: 45000,
        reason: "MANDATE_CANCELLED",
    }, // STUB:
    {
        patientId: "p-124",
        mandateRef: "DDM-00174",
        attempts: 4,
        successfulAttempts: 3,
        successful: 212500,
        failed: 37500,
        reason: "INSUFFICIENT_FUNDS",
    }, // STUB:
    {
        patientId: "p-123",
        mandateRef: "DDM-00179",
        attempts: 2,
        successfulAttempts: 2,
        successful: 120000,
        failed: 0,
        reason: null,
    }, // STUB:
    {
        patientId: "p-122",
        mandateRef: "DDM-00183",
        attempts: 3,
        successfulAttempts: 2,
        successful: 168000,
        failed: 28000,
        reason: "INSUFFICIENT_FUNDS",
    }, // STUB:
    {
        patientId: "p-121",
        mandateRef: "DDM-00188",
        attempts: 2,
        successfulAttempts: 2,
        successful: 98000,
        failed: 0,
        reason: null,
    }, // STUB:
    {
        patientId: "p-120",
        mandateRef: "DDM-00192",
        attempts: 3,
        successfulAttempts: 2,
        successful: 150000,
        failed: 34000,
        reason: "ACCOUNT_RESTRICTED",
    }, // STUB:
    {
        patientId: "p-119",
        mandateRef: "DDM-00197",
        attempts: 2,
        successfulAttempts: 1,
        successful: 98000,
        failed: 14000,
        reason: "MANDATE_CANCELLED",
    }, // STUB:
];

/** How each period scales the monthly stub figures. */
const SCALE: Record<ReportPeriod, number> = {
    weekly: 0.25, // STUB: the API returns figures for the period itself
    monthly: 1, // STUB:
    quarterly: 3, // STUB:
};

/** One point on a report chart: a day (or a week, for a quarter). */
export type ReportPoint = {
    /** ISO date of the day, or of the week's first day. */
    date: string;
    /** The x axis tick: the day of the month, or "5 Oct" for a week. */
    tick: string;
    a: number;
    b: number;
};

const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

/** The days (or weeks) the period covers, ending on the report date. */
function buckets(period: ReportPeriod) {
    const end = new Date(Date.UTC(2026, 11, 30)); // STUB: the period end comes from the API
    const step = period === "quarterly" ? 7 : 1;
    const count = period === "weekly" ? 7 : period === "monthly" ? 30 : 13;
    return Array.from({ length: count }, (_, index) => {
        const day = new Date(end);
        day.setUTCDate(end.getUTCDate() - (count - 1 - index) * step);
        return {
            date: day.toISOString().slice(0, 10),
            tick:
                period === "quarterly"
                    ? `${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}`
                    : String(day.getUTCDate()),
        };
    });
}

/** A repeatable wobble, so the stub series look like real days. */
function weights(count: number, seed: number) {
    return Array.from({ length: count }, (_, index) => {
        const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
        return 0.7 + (x - Math.floor(x)) * 0.6 + index * 0.012;
    });
}

/** Spreads `total` over the buckets so the series adds up to the total. */
function spread(total: number, w: number[]) {
    const sum = w.reduce((a, b) => a + b, 0);
    return w.map(value => Math.round((total * value) / sum));
}

const sum = <T>(rows: readonly T[], pick: (row: T) => number) =>
    rows.reduce((total, row) => total + pick(row), 0);

export type RevenueReport = {
    rows: RevenueRow[];
    invoices: number;
    invoiced: number;
    collected: number;
    /** a: invoiced, b: collected. */
    series: ReportPoint[];
};

export type EarningsReport = {
    rows: EarningsRow[];
    gross: number;
    deductions: number;
    net: number;
    /** a: net earnings, b: deductions applied. */
    series: ReportPoint[];
};

export type CollectionReport = {
    rows: CollectionRow[];
    attempts: number;
    successful: number;
    failed: number;
    reasons: { reason: FailureReason; amount: number }[];
};

type Filter = { period: ReportPeriod; patientId: string | null };

function series(
    period: ReportPeriod,
    totalA: number,
    totalB: number,
    seed: number,
): ReportPoint[] {
    const days = buckets(period);
    const w = weights(days.length, seed);
    const a = spread(totalA, w);
    // The second series follows the first, a little offset, like real days.
    const b = spread(
        totalB,
        w.map((value, i) => value * (0.9 + (i % 3) * 0.05)),
    );
    return days.map((day, i) => ({ ...day, a: a[i], b: b[i] }));
}

/** STUB: becomes the revenue summary query. */
export function revenueReport({ period, patientId }: Filter): RevenueReport {
    const scale = SCALE[period];
    const rows = REVENUE_ROWS.filter(
        row => !patientId || row.patientId === patientId,
    ).map(({ patientId: id, ...row }) => ({
        ...row,
        patient: patient(id),
        invoiced: row.invoiced * scale,
        collected: row.collected * scale,
        invoices: Math.max(1, Math.round(row.invoices * scale)),
    }));
    const invoiced = sum(rows, r => r.invoiced);
    const collected = sum(rows, r => r.collected);
    return {
        rows,
        invoices: sum(rows, r => r.invoices),
        invoiced,
        collected,
        series: rows.length ? series(period, invoiced, collected, 1) : [],
    };
}

/** STUB: becomes the earnings payout query. */
export function earningsReport({ period, patientId }: Filter): EarningsReport {
    const scale = SCALE[period];
    const rows = EARNINGS_ROWS.filter(
        row => !patientId || row.patientIds.includes(patientId),
    ).map(row => ({
        ...row,
        visits: Math.max(1, Math.round(row.visits * scale)),
        hours: row.hours * scale,
        gross: row.gross * scale,
        deductions: row.deductions * scale,
    }));
    const gross = sum(rows, r => r.gross);
    const deductions = sum(rows, r => r.deductions);
    return {
        rows,
        gross,
        deductions,
        net: gross - deductions,
        series: rows.length
            ? series(period, gross - deductions, deductions, 2)
            : [],
    };
}

/** STUB: becomes the collection performance query. */
export function collectionReport({
    period,
    patientId,
}: Filter): CollectionReport {
    const scale = SCALE[period];
    const rows = COLLECTION_ROWS.filter(
        row => !patientId || row.patientId === patientId,
    ).map(({ patientId: id, ...row }) => ({
        ...row,
        patient: patient(id),
        successful: row.successful * scale,
        failed: row.failed * scale,
    }));
    const reasons = (Object.keys(FAILURE_REASON_LABEL) as FailureReason[])
        .map(reason => ({
            reason,
            amount: sum(
                rows.filter(r => r.reason === reason),
                r => r.failed,
            ),
        }))
        .filter(item => item.amount > 0)
        .sort((x, y) => y.amount - x.amount);
    return {
        rows,
        attempts: sum(rows, r => r.attempts),
        successful: sum(rows, r => r.successful),
        failed: sum(rows, r => r.failed),
        reasons,
    };
}
