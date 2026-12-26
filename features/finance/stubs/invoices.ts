/*
 * Placeholder patient invoices. No endpoint serves these yet, so every value
 * is a stub (spec 0010).
 */

import {
    FINANCE_ADMIN,
    PATIENTS,
    type Patient,
} from "@/features/finance/stubs/people";

export type InvoiceStatus = "PAID" | "DRAFT" | "SENT" | "OVERDUE";

export type InvoiceItem = {
    service: string;
    quantity: number;
    /** "episode", "visit": pluralised for display. */
    unit: string;
    /** NGN per unit. */
    unitRate: number;
};

export type InvoiceActivity = {
    at: string;
    actor: string;
    event: string;
    details: string;
};

export type Invoice = {
    number: string;
    patient: Patient;
    recipient: "FAMILY" | "PATIENT";
    periodStart: string;
    periodEnd: string;
    dueDate: string;
    issuedAt: string;
    items: InvoiceItem[];
    status: InvoiceStatus;
    generatedBy: { name: string; role: string; email: string };
    generatedAt: string;
    activity: InvoiceActivity[];
};

/** The services an invoice line can bill, with their default unit and rate. */
export const SERVICE_TYPES = [
    {
        value: "post-discharge",
        label: "Post-discharge care",
        unit: "episode",
        rate: 96000,
    }, // STUB:
    { value: "care-visit", label: "Care Visits", unit: "visit", rate: 6000 }, // STUB:
    { value: "night-care", label: "Night care", unit: "night", rate: 15000 }, // STUB:
    {
        value: "physio",
        label: "Physiotherapy session",
        unit: "session",
        rate: 12000,
    }, // STUB:
] as const;

const ITEMS: InvoiceItem[] = [
    {
        service: "Post-discharge care",
        quantity: 1,
        unit: "episode",
        unitRate: 96000,
    }, // STUB:
    { service: "Care Visits", quantity: 4, unit: "visit", unitRate: 6000 }, // STUB:
];

type Seed = [
    number: string,
    patient: number,
    start: string,
    end: string,
    due: string,
    status: InvoiceStatus,
    items: InvoiceItem[],
];

const SEEDS: Seed[] = [
    [
        "INV-2026-0110",
        4,
        "2026-12-01",
        "2026-12-31",
        "2026-12-24",
        "SENT",
        [
            {
                service: "Standard Home Care",
                quantity: 1,
                unit: "month",
                unitRate: 45000,
            },
        ],
    ], // STUB: converted from direct debit DDM-00142
    [
        "INV-2026-0108",
        0,
        "2026-11-01",
        "2026-11-30",
        "2026-12-20",
        "PAID",
        [
            {
                service: "Care Visits",
                quantity: 11,
                unit: "visit",
                unitRate: 6000,
            },
        ],
    ], // STUB:
    [
        "INV-2026-0107",
        1,
        "2026-11-01",
        "2026-11-30",
        "2026-12-18",
        "DRAFT",
        [
            {
                service: "Care Visits",
                quantity: 8,
                unit: "visit",
                unitRate: 10000,
            },
        ],
    ], // STUB:
    [
        "INV-2026-0106",
        2,
        "2026-11-01",
        "2026-11-30",
        "2026-12-05",
        "PAID",
        [ITEMS[0]],
    ], // STUB:
    [
        "INV-2026-0105",
        3,
        "2026-11-01",
        "2026-11-30",
        "2026-11-28",
        "SENT",
        [
            {
                service: "Care Visits",
                quantity: 2,
                unit: "visit",
                unitRate: 10000,
            },
        ],
    ], // STUB:
    [
        "INV-2026-0104",
        0,
        "2026-10-01",
        "2026-10-31",
        "2026-11-28",
        "OVERDUE",
        ITEMS,
    ], // STUB:
    [
        "INV-2026-0103",
        4,
        "2026-10-01",
        "2026-10-31",
        "2026-11-15",
        "SENT",
        [
            {
                service: "Night care",
                quantity: 2,
                unit: "night",
                unitRate: 15000,
            },
        ],
    ], // STUB:
];

function activityFor(status: InvoiceStatus, patient: Patient, start: string) {
    const generated = `${start.slice(0, 8)}01T11:10:00+01:00`;
    const sent = `${start.slice(0, 8)}01T11:20:00+01:00`;
    const actor = FINANCE_ADMIN.name;
    const log: InvoiceActivity[] = [
        {
            at: generated,
            actor,
            event: "Draft generated",
            details: "Per diem prorated through 18 Nov 2026",
        }, // STUB:
    ];
    if (status !== "DRAFT") {
        log.unshift({
            at: sent,
            actor,
            event: "Invoice sent",
            details: `Invoice sent to ${patient.familyContact.name}`,
        }); // STUB:
    }
    if (status === "OVERDUE" || status === "PAID") {
        log.unshift({
            at: "2026-11-29T00:00:00+01:00",
            actor: "System",
            event: status === "PAID" ? "Payment received" : "Marked overdue",
            details:
                status === "PAID"
                    ? "Paid in full by bank transfer"
                    : "Due date passed with an outstanding balance",
        }); // STUB:
    }
    return log;
}

export const INVOICES_STUB: Invoice[] = SEEDS.map(
    ([number, p, start, end, due, status, items]) => {
        const patient = PATIENTS[p];
        return {
            number,
            patient,
            recipient: "FAMILY",
            periodStart: `${start}T00:00:00+01:00`,
            periodEnd: `${end}T00:00:00+01:00`,
            dueDate: `${due}T00:00:00+01:00`,
            issuedAt: `${start.slice(0, 8)}10T09:00:00+01:00`,
            items,
            status,
            generatedBy: FINANCE_ADMIN,
            generatedAt: `${start.slice(0, 8)}01T11:10:00+01:00`,
            activity: activityFor(status, patient, start),
        };
    },
);

export function findInvoice(number: string) {
    return INVOICES_STUB.find(invoice => invoice.number === number) ?? null;
}

export function invoiceTotal(items: readonly InvoiceItem[]) {
    return items.reduce((sum, item) => sum + item.quantity * item.unitRate, 0);
}

/** "1 episode", "4 visits" */
export function formatQuantity(item: Pick<InvoiceItem, "quantity" | "unit">) {
    return `${item.quantity} ${item.unit}${item.quantity === 1 ? "" : "s"}`;
}
