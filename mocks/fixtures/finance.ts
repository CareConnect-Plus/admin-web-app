import type {
    Activity,
    Calculation,
    Collection,
    DeductionDetail,
    DeductionSet,
    EarningDetail,
    EarningRow,
    Entry,
    InvoiceDetail,
    InvoiceRow,
    MandateDetail,
    MandateRow,
    PayBandDetail,
    PayoutRow,
} from "@/features/finance/types";
import type { PickerOption } from "@/features/pickers/types";
import { mockActivity, mockDay } from "@/mocks/fixtures/clinical";
import { MOCK_CARERS, mockPatientId } from "@/mocks/fixtures/patients";
import { mockVisitId } from "@/mocks/fixtures/visits";

/*
 * STUB: made up finance records for the mock API (spec 0010). Days count from
 * when the store is seeded, so "yesterday" always has visits to pay.
 */

export type MockPayout = {
    payout: PayoutRow;
    /** The visits it pays, or paid before it failed. */
    visitIds: string[];
    history: Activity[];
};
export type MockFinance = {
    earnings: EarningDetail[];
    payouts: MockPayout[];
    mandates: MandateDetail[];
    invoices: InvoiceDetail[];
    payBands: PayBandDetail[];
    deductions: DeductionDetail[];
};

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const mockPayoutId = (n: number) => uuid(1, n);
export const mockMandateId = (n: number) => uuid(1, 1000 + n);
export const mockCollectionId = (n: number) => uuid(1, 2000 + n);
export const mockInvoiceId = (n: number) => uuid(1, 3000 + n);
export const mockPayBandId = (n: number) => uuid(1, 4000 + n);
export const mockDeductionId = (n: number) => uuid(1, 5000 + n);

export const MOCK_STAFF_TYPES: PickerOption[] = [
    "Senior Carer",
    "Junior Carer",
    "Registered Nurse",
    "Specialist Nurse",
].map((name, i) => ({ id: uuid(2, i + 1), name, detail: null }));

/** Carers by their place in `MOCK_CARERS`. The last one has no bank account. */
export const MOCK_BANKS: Record<string, [bank: string, masked: string]> = {
    [MOCK_CARERS[0].id]: ["Access Bank", "******2041"],
    [MOCK_CARERS[1].id]: ["GTBank", "******8172"],
    [MOCK_CARERS[2].id]: ["UBA", "******5209"],
    [MOCK_CARERS[3].id]: ["First Bank", "******0384"],
};

const kobo = (value: number) => Math.round(value * 100) / 100;
/** STUB: the platform fee and the tax, each taken from what is left. */
export const MOCK_FEES: Entry[] = [
    { name: "Platform fee", percent: 10 },
    { name: "Withholding tax", percent: 5 },
];

/** Takes each entry from what is left after the one before. */
export function mockDeduct(gross: number, entries: readonly Entry[]) {
    let left = gross;
    const lines = entries.map(({ name, percent }) => {
        const amount = kobo((left * (percent ?? 0)) / 100);
        left = kobo(left - amount);
        return { name: name ?? "", percent, amount, remaining: left };
    });
    return { lines, net: left, totalDeductions: kobo(gross - left) };
}

export function mockCalculation(minutes: number, rate: number): Calculation {
    const gross = kobo((rate * minutes) / 60);
    const { lines, net, totalDeductions } = mockDeduct(gross, MOCK_FEES);
    return {
        payableMinutes: minutes,
        hourlyRate: rate,
        gross,
        deductions: lines.map(({ name, amount }) => ({ name, amount })),
        totalDeductions,
        net,
    };
}

const at = (days: number, time = "10:00") =>
    new Date(`${mockDay(days)}T${time}:00+01:00`).toISOString();

const PATIENTS: Record<number, string> = {
    128: "Amina Okafor",
    127: "Oluwole Adeyemi",
    126: "Grace Eze",
    125: "Musa Ibrahim",
    124: "Ngozi Nwosu",
    119: "Uche Okonkwo",
};
const patient = (n: number) => ({
    patientId: mockPatientId(n),
    patientName: PATIENTS[n],
});

const earning = (
    n: number,
    carer: number,
    days: number,
    row: Partial<EarningRow> = {},
    detail: Partial<EarningDetail> = {},
): EarningDetail => ({
    earning: {
        visitId: mockVisitId(n),
        visitRef: `VIS-00${n}`,
        earnedAt: at(days),
        carerId: MOCK_CARERS[carer].id,
        carerName: MOCK_CARERS[carer].name,
        staffTypeName: MOCK_STAFF_TYPES[carer % 4].name,
        ...patient(128 - (n % 4)),
        actualMinutes: 150,
        capMinutes: 120,
        capped: true,
        status: "PENDING",
        failureReason: null,
        payBandMissing: false,
        payBandId: mockPayBandId(1),
        payBandName: "Senior Carer Band",
        ...mockCalculation(120, 2500),
        ...row,
    },
    payoutId: null,
    payoutReference: null,
    payoutStatus: null,
    settledAt: null,
    visitClosedAt: at(days, "09:55"),
    pinCaptured: true,
    dispute: null,
    history: [mockActivity("EARNING_CALCULATED", null, at(days))],
    ...detail,
});

function seedEarnings(): EarningDetail[] {
    const inPayout = (n: number, status: PayoutRow["status"]) => ({
        payoutId: mockPayoutId(n),
        payoutReference: `PAY-2026-00${n}`,
        payoutStatus: status,
    });
    return [
        earning(168, 0, -2),
        earning(167, 1, -3, {
            payBandMissing: true,
            payBandId: null,
            payBandName: null,
            ...mockCalculation(120, 1500),
        }),
        earning(
            166,
            2,
            -4,
            { status: "DISPUTED" },
            {
                dispute: {
                    source: "CARER_DISPUTE",
                    reference: "DSP-00012",
                    reason: "Wrong hours",
                    details: "I stayed for three hours, not two.",
                    raisedByName: "Sola Akinwale",
                    raisedAt: at(-3),
                    amountOnHold: mockCalculation(120, 2500).net,
                },
            },
        ),
        earning(165, 3, -5, {
            status: "FAILED",
            failureReason: "PATIENT_NOT_CONFIRMED",
        }),
        earning(164, 2, -8, {}, inPayout(127, "PENDING")),
        earning(
            163,
            0,
            -10,
            { status: "SETTLED" },
            { ...inPayout(128, "PROCESSED"), settledAt: at(-7) },
        ),
        earning(162, 1, -12),
        // The carer has no bank account, so a run skips this one.
        earning(161, 4, -6),
    ];
}

const payout = (
    n: number,
    carer: number,
    status: PayoutRow["status"],
    visits: number[],
    row: Partial<PayoutRow> = {},
): MockPayout => {
    const [bankName, accountMasked] = MOCK_BANKS[MOCK_CARERS[carer].id];
    return {
        payout: {
            id: mockPayoutId(n),
            reference: `PAY-2026-00${n}`,
            carerId: MOCK_CARERS[carer].id,
            carerName: MOCK_CARERS[carer].name,
            amount: mockCalculation(120, 2500).net,
            status,
            frequency: "WEEKLY",
            periodStart: mockDay(-14),
            periodEnd: mockDay(-8),
            bankName,
            accountMasked,
            failureReason: null,
            initiatedAt: at(-7, "10:30"),
            processedAt: status === "PROCESSED" ? at(-7) : null,
            ...row,
        },
        visitIds: visits.map(mockVisitId),
        history: [mockActivity("PAYOUT_CREATED", "Kemi Olusanya", at(-7))],
    };
};

const collection = (
    n: number,
    status: Collection["status"],
    row: Partial<Collection> = {},
): Collection => ({
    id: mockCollectionId(n),
    periodStart: mockDay(-30),
    periodEnd: mockDay(-1),
    amount: 45000,
    status,
    attempts: 1,
    failureReason: status === "FAILED" ? "Insufficient funds" : null,
    invoiceId: null,
    attemptedAt: at(-2),
    completedAt: status === "PENDING" ? null : at(-1),
    ...row,
});

const mandate = (
    n: number,
    patientNumber: number,
    status: MandateRow["status"],
    collections: Collection[],
    row: Partial<MandateRow> = {},
): MandateDetail => ({
    mandate: {
        id: mockMandateId(n),
        reference: `DDM-00${n}`,
        ...patient(patientNumber),
        amount: 45000,
        frequency: "MONTHLY",
        bankName: "GTBank",
        accountName: PATIENTS[patientNumber],
        accountMasked: "******8172",
        status,
        nextDebitOn: status === "ACTIVE" ? mockDay(0) : null,
        cancelReason: null,
        cancelledAt: null,
        registeredByName: "Kemi Olusanya",
        createdAt: at(-60),
        lastCollectionOn: collections[0]?.periodEnd ?? null,
        lastCollectionStatus: collections[0]?.status ?? null,
        ...row,
    },
    collections,
    history: [mockActivity("MANDATE_REGISTERED", "Kemi Olusanya", at(-60))],
});

const seedMandates = () => [
    mandate(146, 128, "ACTIVE", [
        collection(1, "PENDING"),
        collection(2, "FAILED", {
            periodStart: mockDay(-60),
            periodEnd: mockDay(-31),
            attemptedAt: at(-32),
        }),
    ]),
    mandate(
        145,
        127,
        "ACTIVE",
        [collection(3, "SUCCESSFUL", { amount: 60000 })],
        { amount: 60000 },
    ),
    mandate(144, 126, "PENDING", []),
    mandate(143, 125, "CANCELLED", [collection(4, "FAILED")], {
        cancelReason: "The family moved to bank transfer.",
        cancelledAt: at(-1),
    }),
];

const invoice = (
    n: number,
    patientNumber: number,
    status: InvoiceRow["status"],
    dueInDays: number,
    detail: Partial<InvoiceDetail> = {},
): InvoiceDetail => ({
    invoice: {
        id: mockInvoiceId(n),
        reference: `INV-2026-00${n}`,
        ...patient(patientNumber),
        periodStart: mockDay(-31),
        periodEnd: mockDay(-2),
        total: 120000,
        dueDate: mockDay(dueInDays),
        status,
        createdAt: at(-1),
        paidAt: status === "PAID" ? at(0, "00:30") : null,
    },
    recipient: "PATIENT",
    recipientName: PATIENTS[patientNumber],
    contactEmail: "patient@example.com",
    createdByName: "Kemi Olusanya",
    items: [
        {
            description: "Post-discharge care",
            quantity: 1,
            unitPrice: 96000,
            amount: 96000,
        },
        {
            description: "Care visits",
            quantity: 4,
            unitPrice: 6000,
            amount: 24000,
        },
    ],
    history: [mockActivity("INVOICE_CREATED", "Kemi Olusanya", at(-1))],
    ...detail,
});

const seedInvoices = () => [
    invoice(108, 119, "DRAFT", 14, {
        recipient: "FAMILY",
        recipientName: "Sarah Okonkwo",
        contactEmail: "sarah.okonkwo@example.com",
    }),
    invoice(107, 128, "SENT", 7),
    invoice(106, 127, "OVERDUE", -3),
    invoice(105, 126, "PAID", -5),
];

const payBand = (
    n: number,
    name: string,
    hourlyRate: number,
    staffTypes: number[],
    staffAssigned: number,
    status: "ACTIVE" | "ARCHIVED" = "ACTIVE",
): PayBandDetail => ({
    payBand: {
        id: mockPayBandId(n),
        name,
        hourlyRate,
        effectiveDate: mockDay(-90),
        status,
        createdByName: "Kemi Olusanya",
        createdAt: at(-90),
        updatedAt: at(-90),
        staffAssigned,
        staffTypes: staffTypes.map(i => ({
            id: MOCK_STAFF_TYPES[i].id,
            name: MOCK_STAFF_TYPES[i].name,
        })),
    },
    rateHistory: [
        {
            hourlyRate,
            effectiveDate: mockDay(-90),
            changedByName: "Kemi Olusanya",
            changedAt: at(-90),
            current: true,
        },
    ],
    earningsPolicy:
        "Hourly rate × the hours worked, up to the subscription's visit limit.",
});

const deduction = (
    n: number,
    staffType: number,
    status: DeductionSet["status"],
    startsInDays: number,
): DeductionDetail => ({
    deduction: {
        id: mockDeductionId(n),
        staffTypeId: MOCK_STAFF_TYPES[staffType].id,
        staffTypeName: MOCK_STAFF_TYPES[staffType].name,
        effectiveDate: mockDay(startsInDays),
        entries: structuredClone(MOCK_FEES),
        status,
        modifiedByName: "Kemi Olusanya",
        createdAt: at(-90),
        updatedAt: at(-30),
    },
    history: [mockActivity("DEDUCTION_CREATED", "Kemi Olusanya", at(-90))],
});

/** Fresh copies, so one test's changes never reach the next. */
export const seedFinance = (): MockFinance => ({
    earnings: seedEarnings(),
    payouts: [
        payout(128, 0, "PROCESSED", [163]),
        payout(127, 2, "PENDING", [164]),
        payout(126, 1, "FAILED", [162], {
            failureReason: "The bank could not find this account.",
        }),
    ],
    mandates: seedMandates(),
    invoices: seedInvoices(),
    payBands: [
        payBand(1, "Senior Carer Band", 2500, [0], 12),
        payBand(2, "Nursing Band", 4000, [2, 3], 5),
        payBand(3, "Starter Band", 1800, [1], 0, "ARCHIVED"),
    ],
    deductions: [
        deduction(1, 0, "ACTIVE", -90),
        deduction(2, 1, "SCHEDULED", 10),
        deduction(3, 2, "ARCHIVED", -200),
    ],
});
