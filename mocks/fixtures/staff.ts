import type {
    Activity,
    Certificate,
    Competency,
    StaffDetail,
    StaffRow,
    StaffStatus,
    StaffType,
    Wallet,
} from "@/features/staff/types";
import { mockActivity, mockDay } from "@/mocks/fixtures/clinical";
import { MOCK_BANKS, MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { MOCK_CARERS, MOCK_SUPERVISORS } from "@/mocks/fixtures/patients";

/*
 * STUB: made up staff and staff types for the mock API (spec 0012). Active
 * carers and supervisors are the ones the dropdowns name, so a person is the
 * same in every mocked module. Days count from when the store is seeded.
 */

export type MockPerson = {
    /** Names of types, bands and supervisors are looked up when answering. */
    detail: StaffDetail;
    /** Where reinstating a suspended person takes them back to. */
    before: StaffStatus;
    history: Activity[];
    competencies: Competency[];
    certificates: Certificate[];
    wallet: Wallet;
};
/** The pay bands of a type live on the finance records, which link to it. */
export type MockStaffType = {
    type: Omit<StaffType, "payBands" | "carersAssigned">;
    history: Activity[];
};
export type MockStaff = { people: MockPerson[]; types: MockStaffType[] };

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** The people who are not active carers or supervisors. */
export const mockStaffId = (n: number) => uuid(3, n);
export const ARCHIVED_TYPE_ID = uuid(2, 5);

const at = (days: number, time = "11:20") =>
    new Date(`${mockDay(days)}T${time}:00+01:00`).toISOString();

const competencies = (): Competency[] => [
    {
        id: uuid(3, 1001),
        code: "BPC",
        title: "Basic Patient Care",
        description:
            "Demonstrates understanding of safe, respectful and compassionate patient care.",
        achievedAt: mockDay(-90),
        expiresAt: mockDay(275),
        details: "Completed during onboarding.",
        status: "ACTIVE",
        required: false,
    },
    {
        id: uuid(3, 1002),
        code: "MED",
        title: "Medication Administration",
        description:
            "Demonstrates correct procedures for administering medications safely.",
        achievedAt: mockDay(-350),
        expiresAt: mockDay(15),
        details: null,
        status: "EXPIRING_SOON",
        required: true,
    },
    {
        id: uuid(3, 1003),
        code: null,
        title: "Vital Signs Monitoring",
        description: null,
        achievedAt: mockDay(-400),
        expiresAt: mockDay(-35),
        details: null,
        status: "EXPIRED",
        required: false,
    },
];

const certificates = (): Certificate[] => [
    {
        id: uuid(3, 2001),
        title: "Basic Life Support",
        issuingBody: "Nigerian Red Cross Society",
        type: "First aid",
        certificateNumber: "BLS-20418",
        issuedOn: mockDay(-700),
        expiresOn: mockDay(-5),
        reviewStatus: "APPROVED",
        expired: true,
        fileName: "basic-life-support.pdf",
        contentType: "application/pdf",
        sizeBytes: 1_100_000,
    },
    {
        id: uuid(3, 2002),
        title: "Infection Prevention & Control",
        issuingBody: null,
        type: "Infection control",
        certificateNumber: null,
        issuedOn: mockDay(-120),
        expiresOn: null,
        reviewStatus: "PENDING_REVIEW",
        expired: false,
        fileName: "infection-control.jpg",
        contentType: "image/jpeg",
        sizeBytes: 340_000,
    },
];

const wallet = (id: string, earned: number): Wallet => {
    const bank = MOCK_BANKS[id];
    return {
        currency: "NGN",
        totalEarned: earned,
        available: earned * 0.2,
        pending: earned * 0.05,
        onHold: 0,
        paidOut: earned * 0.75,
        bank: bank
            ? {
                  bankName: bank[0],
                  accountMasked: bank[1],
                  accountName: null,
                  // The third carer's account is still being checked.
                  status:
                      id === MOCK_CARERS[2].id ? "PENDING_CHECK" : "VERIFIED",
                  payoutFrequency: "WEEKLY",
              }
            : null,
        nextPayoutOn: bank ? mockDay(3) : null,
        payouts: bank
            ? [
                  {
                      id: uuid(3, 3001),
                      reference: "PAY-2026-00128",
                      amount: 42500,
                      periodStart: mockDay(-14),
                      periodEnd: mockDay(-8),
                      status: "PROCESSED",
                      failureReason: null,
                      initiatedAt: at(-7),
                      processedAt: at(-6),
                  },
                  {
                      id: uuid(3, 3002),
                      reference: "PAY-2026-00121",
                      amount: 38000,
                      periodStart: mockDay(-21),
                      periodEnd: mockDay(-15),
                      status: "FAILED",
                      failureReason: "The bank could not find this account.",
                      initiatedAt: at(-14),
                      processedAt: null,
                  },
              ]
            : [],
    };
};

type Seed = {
    id: string;
    name: string;
    role: "CARER" | "SUPERVISOR";
    /** Their type's place in `MOCK_STAFF_TYPES`. */
    type: number;
    /** A finance pay band id. */
    payBandId: string | null;
    addedDaysAgo: number;
    row?: Partial<StaffRow>;
    detail?: Partial<StaffDetail>;
    before?: StaffStatus;
};

/** A new person with nothing filled in by themselves yet. */
export const mockPerson = (
    row: StaffRow,
    detail: Partial<StaffDetail>,
    by: string,
): MockPerson => ({
    detail: {
        staff: row,
        phone: null,
        dateOfBirth: null,
        gender: null,
        address: null,
        ninMasked: null,
        bvnMasked: null,
        supervisorId: null,
        supervisorName: null,
        startDate: null,
        statusChange: null,
        inviteExpiresAt: null,
        visitsToReassign: 0,
        ...detail,
    },
    before: "ACTIVE",
    history: [mockActivity("STAFF_ADDED", by, row.addedAt ?? undefined)],
    competencies: [],
    certificates: [],
    wallet: wallet("", 0),
});

function person(seed: Seed): MockPerson {
    const { id, name, role, addedDaysAgo } = seed;
    const row: StaffRow = {
        id,
        fullName: name,
        // The id keeps a carer and a supervisor of one name apart.
        email: `${name.toLowerCase().replaceAll(" ", ".")}.${id[0]}@example.com`,
        avatarUrl: null,
        role,
        staffTypeId: MOCK_STAFF_TYPES[seed.type].id,
        staffTypeName: null,
        payBandId: seed.payBandId,
        payBandName: null,
        hourlyRate: null,
        addedAt: at(-addedDaysAgo),
        status: "ACTIVE",
        ...seed.row,
    };
    const invited = row.status === "INVITED";
    return {
        ...mockPerson(
            row,
            {
                startDate: mockDay(-addedDaysAgo),
                ...(!invited && {
                    phone: "+234 701 234 5678",
                    dateOfBirth: "1993-03-02",
                    gender: "FEMALE",
                    address: "12 Allen Avenue, Ikeja, Lagos",
                    ninMasked: "*******7421",
                    bvnMasked: "*******5980",
                }),
                ...seed.detail,
            },
            "Kemi Olusanya",
        ),
        before: seed.before ?? "ACTIVE",
        competencies: invited ? [] : competencies(),
        certificates: invited ? [] : certificates(),
        wallet: wallet(id, invited ? 0 : 560_000),
    };
}

const SENIOR_BAND = uuid(1, 4001);
const NURSING_BAND = uuid(1, 4002);
const STARTER_BAND = uuid(1, 4003);
const BAND_OF_TYPE = [SENIOR_BAND, STARTER_BAND, NURSING_BAND, NURSING_BAND];

const seedPeople = (): MockPerson[] => [
    person({
        id: mockStaffId(1),
        name: "Chidi Okonkwo",
        role: "CARER",
        type: 0,
        payBandId: SENIOR_BAND,
        addedDaysAgo: 2,
        row: { status: "PENDING_VERIFICATION" },
        detail: { supervisorId: MOCK_SUPERVISORS[0].id },
    }),
    person({
        id: mockStaffId(2),
        name: "Ada Nnaji",
        role: "CARER",
        type: 2,
        payBandId: NURSING_BAND,
        addedDaysAgo: 3,
        row: { status: "INVITED" },
        detail: { inviteExpiresAt: at(4), startDate: mockDay(10) },
    }),
    person({
        id: mockStaffId(3),
        name: "Tobi Lawal",
        role: "SUPERVISOR",
        type: 0,
        payBandId: SENIOR_BAND,
        addedDaysAgo: 20,
        row: { status: "INVITED" },
        detail: { inviteExpiresAt: at(-13) },
    }),
    ...MOCK_CARERS.map(({ id, name }, i) =>
        person({
            id,
            name,
            role: "CARER",
            type: i % 4,
            payBandId: BAND_OF_TYPE[i % 4],
            addedDaysAgo: 30 + i * 12,
            detail: {
                supervisorId:
                    i === 4
                        ? null
                        : MOCK_SUPERVISORS[i % MOCK_SUPERVISORS.length].id,
            },
        }),
    ),
    ...MOCK_SUPERVISORS.map(({ id, name }, i) =>
        person({
            id,
            name,
            role: "SUPERVISOR",
            type: 0,
            payBandId: SENIOR_BAND,
            addedDaysAgo: 100 + i * 12,
            // The last one leaves next week.
            detail:
                i === MOCK_SUPERVISORS.length - 1
                    ? {
                          statusChange: {
                              status: "DEACTIVATED",
                              reason: "Contract ended",
                              details: null,
                              effectiveOn: mockDay(7),
                              scheduled: true,
                          },
                      }
                    : {},
        }),
    ),
    person({
        id: mockStaffId(4),
        name: "Uche Bello",
        role: "CARER",
        type: 0,
        payBandId: SENIOR_BAND,
        addedDaysAgo: 200,
        row: { status: "SUSPENDED" },
        detail: {
            statusChange: {
                status: "SUSPENDED",
                reason: "Expired certification",
                details: "Waiting for a new first aid certificate.",
                effectiveOn: mockDay(-4),
                scheduled: false,
            },
        },
    }),
    person({
        id: mockStaffId(5),
        name: "Femi Adeyemi",
        role: "CARER",
        type: 0,
        payBandId: SENIOR_BAND,
        addedDaysAgo: 220,
        row: { status: "SUSPENDED" },
        detail: {
            statusChange: {
                status: "DEACTIVATED",
                reason: "Resigned",
                details: null,
                effectiveOn: mockDay(5),
                scheduled: true,
            },
        },
    }),
    person({
        id: mockStaffId(6),
        name: "Bola Martins",
        role: "CARER",
        type: 0,
        payBandId: SENIOR_BAND,
        addedDaysAgo: 400,
        row: { status: "DEACTIVATED" },
        detail: {
            statusChange: {
                status: "DEACTIVATED",
                reason: "Resigned",
                details: null,
                effectiveOn: mockDay(-60),
                scheduled: false,
            },
        },
    }),
];

const TYPE_TEXT: [description: string, competencies: string[]][] = [
    [
        "Leads care delivery and supports junior carers.",
        ["Medication Administration", "Moving & Handling", "Safeguarding"],
    ],
    [
        "Provides daily personal care and support.",
        ["Care Certificate", "Moving & Handling", "Safeguarding"],
    ],
    [
        "Provides nursing care and oversees care plans.",
        ["NMC Registration", "Basic Life Support"],
    ],
    [
        "Delivers specialist clinical and nursing care.",
        ["NMC Registration", "Clinical Assessment"],
    ],
];

const seedTypes = (): MockStaffType[] => [
    ...MOCK_STAFF_TYPES.map(({ id, name }, i): MockStaffType => ({
        type: {
            id,
            name,
            description: TYPE_TEXT[i][0],
            competencies: [...TYPE_TEXT[i][1]],
            status: "ACTIVE",
            createdByName: "Kemi Olusanya",
            createdAt: at(-90),
            updatedAt: at(-30),
        },
        history: [mockActivity("STAFF_TYPE_CREATED", "Kemi Olusanya", at(-90))],
    })),
    {
        type: {
            id: ARCHIVED_TYPE_ID,
            name: "Care Assistant",
            description: null,
            competencies: ["Care Certificate"],
            status: "ARCHIVED",
            createdByName: null,
            createdAt: at(-500),
            updatedAt: at(-120),
        },
        history: [mockActivity("STAFF_TYPE_ARCHIVED", null, at(-120))],
    },
];

/** Fresh copies, so one test's changes never reach the next. */
export const seedStaff = (): MockStaff => ({
    people: seedPeople(),
    types: seedTypes(),
});
