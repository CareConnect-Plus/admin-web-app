/*
 * Placeholder staff records (spec 0012). No endpoint serves these yet, so
 * every value is a stub, read off the Figma Staff Management frames.
 */

import type { StaffRole } from "@/features/staff/stubs/catalog";

export type StaffStatus =
    "ACTIVE" | "PENDING_VERIFICATION" | "INVITED" | "SUSPENDED" | "DEACTIVATED";

export type Gender = "Male" | "Female";

/** One entry in an audit card: "Profile created" / detail · when / by. */
export type AuditEntry = {
    title: string;
    detail: string;
    at: string;
    by: string;
};

export type CompetencyStatus = "ACTIVE" | "EXPIRED" | "EXPIRING_SOON";

export type Competency = {
    id: string;
    name: string;
    description: string;
    status: CompetencyStatus;
    achievedOn: string;
    expiresOn: string;
    covers: string[];
    training: {
        course: string;
        format: string;
        minutes: number;
        completedOn: string;
        result: "Passed" | "Failed";
        score: number;
    };
};

export type CertificateStatus = "ACTIVE" | "EXPIRED";

export type Certificate = {
    id: string;
    name: string;
    type: string;
    issuer: string;
    issuedOn: string;
    expiresOn: string | null;
    fileName: string;
    /** Megabytes. */
    fileSize: number;
    status: CertificateStatus;
};

export type WalletTransaction = {
    id: string;
    date: string;
    description: string;
    amount: number;
};

export type BankAccount = {
    bankName: string;
    accountNumber: string;
    accountName: string;
    verified: boolean;
};

export type PayoutConfig = {
    frequency: string;
    day: string;
    effectiveFrom: string;
    nextPayoutOn: string;
};

export type StaffMember = {
    id: string;
    /** "STAFF-00124". */
    code: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
    role: StaffRole;
    staffTypeId: string | null;
    payBandId: string | null;
    supervisorId: string | null;
    startDate: string | null;
    addedAt: string;
    status: StaffStatus;
    dateOfBirth: string | null;
    phone: string | null;
    gender: Gender | null;
    /** Last four digits only; the rest is never sent to the browser. */
    ninLast4: string | null;
    bvnLast4: string | null;
    audit: AuditEntry[];
    competencies: Competency[];
    competencyAudit: AuditEntry[];
    certificates: Certificate[];
    certificateAudit: AuditEntry[];
    wallet: {
        total: number;
        available: number;
        pending: number;
        paidOut: number;
    };
    transactions: WalletTransaction[];
    bank: BankAccount | null;
    payout: PayoutConfig | null;
};

const CREATED: AuditEntry = {
    title: "Profile created", // STUB:
    detail: "Profile created", // STUB:
    at: "2024-12-07T11:20:00+01:00", // STUB:
    by: "Created by: Chuka Eze (Tenant Admin)", // STUB:
};

const COMPETENCIES: Competency[] = [
    {
        id: "comp-basic-care", // STUB:
        name: "Basic Patient Care", // STUB:
        description:
            "Demonstrates understanding of safe, respectful and compassionate patient care.", // STUB:
        status: "ACTIVE", // STUB:
        achievedOn: "2026-10-05", // STUB:
        expiresOn: "2027-10-05", // STUB:
        covers: [
            "Person centred care", // STUB:
            "Dignity and privacy", // STUB:
            "Infection control basics", // STUB:
            "Recording care notes", // STUB:
        ],
        training: {
            course: "Basic Patient Care", // STUB:
            format: "Text-based learning", // STUB:
            minutes: 15, // STUB:
            completedOn: "2026-10-05", // STUB:
            result: "Passed", // STUB:
            score: 90, // STUB:
        },
    },
    {
        id: "comp-vital-signs", // STUB:
        name: "Vital Signs Monitoring", // STUB:
        description:
            "Accurately measures and records patient vital signs in a timely manner.", // STUB:
        status: "EXPIRED", // STUB:
        achievedOn: "2025-09-12", // STUB:
        expiresOn: "2026-09-12", // STUB:
        covers: [
            "Blood pressure and pulse", // STUB:
            "Temperature and respiration", // STUB:
            "Oxygen saturation", // STUB:
            "Escalating abnormal readings", // STUB:
        ],
        training: {
            course: "Vital Signs Monitoring", // STUB:
            format: "Video learning", // STUB:
            minutes: 25, // STUB:
            completedOn: "2025-09-12", // STUB:
            result: "Passed", // STUB:
            score: 84, // STUB:
        },
    },
    {
        id: "comp-medication", // STUB:
        name: "Medication Administration", // STUB:
        description:
            "Demonstrates correct procedures for administering medications safely and effectively.", // STUB:
        status: "EXPIRING_SOON", // STUB:
        achievedOn: "2026-01-05", // STUB:
        expiresOn: "2027-01-05", // STUB:
        covers: [
            "Medication safety checks", // STUB:
            "Safe medication handling", // STUB:
            "Accurate medication recording", // STUB:
            "Reporting medication concerns", // STUB:
        ],
        training: {
            course: "Medication Safety", // STUB:
            format: "Text-based learning", // STUB:
            minutes: 15, // STUB:
            completedOn: "2026-01-05", // STUB:
            result: "Passed", // STUB:
            score: 90, // STUB:
        },
    },
];

const COMPETENCY_AUDIT: AuditEntry[] = [
    {
        title: "Competency achieved", // STUB:
        detail: "", // STUB:
        at: "2024-12-07T11:20:00+01:00", // STUB:
        by: "Uploaded by Helen Adeyemi", // STUB:
    },
];

function certificates(firstName: string, lastName: string): Certificate[] {
    const file = (code: string, year: number) =>
        `${firstName}_${lastName}_${code}_${year}.pdf`;
    return [
        {
            id: "cert-bls", // STUB:
            name: "Basic Life Support (BLS) & First Aid", // STUB:
            type: "Basic Life Support (BLS) & First Aid", // STUB:
            issuer: "Nigerian Red Cross Society", // STUB:
            issuedOn: "2024-12-07", // STUB:
            expiresOn: "2026-12-07", // STUB:
            fileName: file("BLS", 2024), // STUB:
            fileSize: 1.1, // STUB:
            status: "EXPIRED", // STUB:
        },
        {
            id: "cert-fac", // STUB:
            name: "First Aid & CPR Certification", // STUB:
            type: "First Aid & CPR Certification", // STUB:
            issuer: "St John Ambulance", // STUB:
            issuedOn: "2025-06-20", // STUB:
            expiresOn: "2027-06-20", // STUB:
            fileName: file("FAC", 2025), // STUB:
            fileSize: 1.1, // STUB:
            status: "ACTIVE", // STUB:
        },
        {
            id: "cert-ipc", // STUB:
            name: "Infection Prevention & Control", // STUB:
            type: "Infection Prevention & Control", // STUB:
            issuer: "NHS e-Learning for Healthcare", // STUB:
            issuedOn: "2025-09-05", // STUB:
            expiresOn: null, // STUB:
            fileName: file("IPC", 2025), // STUB:
            fileSize: 1.1, // STUB:
            status: "ACTIVE", // STUB:
        },
    ];
}

const CERTIFICATE_AUDIT: AuditEntry[] = [
    {
        title: "Certificate Uploaded", // STUB:
        detail: "Initial onboarding upload", // STUB:
        at: "2024-12-07T11:20:00+01:00", // STUB:
        by: "Uploaded by Helen Adeyemi", // STUB:
    },
];

const EMPTY_WALLET = { total: 0, available: 0, pending: 0, paidOut: 0 };

type Seed = Pick<
    StaffMember,
    | "id"
    | "code"
    | "fullName"
    | "email"
    | "avatarUrl"
    | "role"
    | "staffTypeId"
    | "payBandId"
    | "supervisorId"
    | "startDate"
    | "addedAt"
    | "status"
> &
    Partial<StaffMember>;

/** A full profile from the list fields; an invited person has filled in nothing yet. */
function profile(seed: Seed): StaffMember {
    const invited = seed.status === "INVITED";
    const [first, ...rest] = seed.fullName.split(" ");
    return {
        dateOfBirth: invited ? null : "1993-03-02", // STUB:
        phone: invited ? null : "+234 701 234 5678", // STUB:
        gender: invited ? null : "Male", // STUB:
        ninLast4: invited ? null : "7421", // STUB:
        bvnLast4: invited ? null : "5980", // STUB:
        audit: [CREATED],
        competencies: invited ? [] : COMPETENCIES,
        competencyAudit: invited ? [] : COMPETENCY_AUDIT,
        certificates: invited ? [] : certificates(first, rest.join("_")),
        certificateAudit: invited ? [] : CERTIFICATE_AUDIT,
        wallet: EMPTY_WALLET,
        transactions: [],
        bank: null,
        payout: null,
        ...seed,
    };
}

// STUB: every record below.
export const STAFF_STUB: StaffMember[] = [
    profile({
        id: "staff-00124",
        code: "STAFF-00124",
        fullName: "Chidi Okonkwo",
        email: "chidi.okonkwo@gmail.com",
        avatarUrl: null,
        role: "CARER",
        staffTypeId: "type-senior-carer",
        payBandId: "band-b",
        supervisorId: "staff-00098",
        startDate: "2026-12-01",
        addedAt: "2026-12-01T09:00:00+01:00",
        status: "PENDING_VERIFICATION",
        wallet: {
            total: 125000,
            available: 110000,
            pending: 15000,
            paidOut: 450000,
        },
        transactions: [
            {
                id: "txn-2",
                date: "2026-12-10",
                description: "Payout",
                amount: 16000,
            },
            {
                id: "txn-1",
                date: "2026-12-09",
                description: "Earnings settlement",
                amount: 4000,
            },
        ],
        bank: {
            bankName: "Access Bank",
            accountNumber: "0123454821",
            accountName: "Chidi Okonkwo",
            verified: true,
        },
        payout: {
            frequency: "Weekly",
            day: "Friday",
            effectiveFrom: "2026-12-01",
            nextPayoutOn: "2026-12-14",
        },
    }),
    profile({
        id: "staff-00131",
        code: "STAFF-00131",
        fullName: "Sarah Eze",
        email: "sarah.eze@brightcare.com",
        avatarUrl: "/stub/staff/sarah-eze.jpg",
        role: "CARER",
        staffTypeId: "type-junior-carer",
        payBandId: "band-a",
        supervisorId: "staff-00098",
        startDate: "2026-11-27",
        addedAt: "2026-11-27T10:12:00+01:00",
        status: "ACTIVE",
        gender: "Female",
    }),
    profile({
        id: "staff-00129",
        code: "STAFF-00129",
        fullName: "Esther Taiwo",
        email: "esther.taiwo@brightcare.com",
        avatarUrl: "/stub/staff/esther-taiwo.jpg",
        role: "SUPERVISOR",
        staffTypeId: "type-specialist-nurse",
        payBandId: "band-d",
        supervisorId: null,
        startDate: "2026-11-25",
        addedAt: "2026-11-25T14:40:00+01:00",
        status: "PENDING_VERIFICATION",
        gender: "Female",
    }),
    profile({
        id: "staff-00117",
        code: "STAFF-00117",
        fullName: "Sola Akinwale",
        email: "sola.akinwale@brightcare.com",
        avatarUrl: "/stub/staff/sola-akinwale.jpg",
        role: "CARER",
        staffTypeId: "type-senior-carer",
        payBandId: "band-b",
        supervisorId: "staff-00098",
        startDate: "2026-11-11",
        addedAt: "2026-11-11T08:05:00+01:00",
        status: "SUSPENDED",
    }),
    profile({
        id: "staff-00110",
        code: "STAFF-00110",
        fullName: "Gbemi Olatunde",
        email: "gbemi.olatunde@brightcare.com",
        avatarUrl: null,
        role: "SUPERVISOR",
        staffTypeId: "type-registered-nurse",
        payBandId: "band-c",
        supervisorId: null,
        startDate: "2026-10-28",
        addedAt: "2026-10-28T11:30:00+01:00",
        status: "INVITED",
    }),
    profile({
        id: "staff-00104",
        code: "STAFF-00104",
        fullName: "Nneka Obiora",
        email: "nneka.obiora@brightcare.com",
        avatarUrl: "/stub/staff/nneka-obiora.jpg",
        role: "CARER",
        staffTypeId: "type-senior-carer",
        payBandId: "band-b",
        supervisorId: "staff-00092",
        startDate: "2026-10-26",
        addedAt: "2026-10-26T16:20:00+01:00",
        status: "DEACTIVATED",
        gender: "Female",
    }),
    profile({
        id: "staff-00098",
        code: "STAFF-00098",
        fullName: "Mercy Asuquo",
        email: "mercy.asuquo@brightcare.com",
        avatarUrl: "/stub/staff/mercy-asuquo.jpg",
        role: "SUPERVISOR",
        staffTypeId: "type-specialist-nurse",
        payBandId: "band-d",
        supervisorId: null,
        startDate: "2026-06-02",
        addedAt: "2026-06-02T09:00:00+01:00",
        status: "ACTIVE",
        gender: "Female",
    }),
    profile({
        id: "staff-00092",
        code: "STAFF-00092",
        fullName: "Regina Nwosu",
        email: "regina.nwosu@brightcare.com",
        avatarUrl: "/stub/staff/type-a1.jpg",
        role: "SUPERVISOR",
        staffTypeId: "type-registered-nurse",
        payBandId: "band-c",
        supervisorId: null,
        startDate: "2026-04-14",
        addedAt: "2026-04-14T09:00:00+01:00",
        status: "ACTIVE",
        gender: "Female",
    }),
    profile({
        id: "staff-00087",
        code: "STAFF-00087",
        fullName: "Tunde Bakare",
        email: "tunde.bakare@brightcare.com",
        avatarUrl: null,
        role: "FINANCE_MANAGER",
        staffTypeId: null,
        payBandId: null,
        supervisorId: null,
        startDate: null,
        addedAt: "2026-03-09T09:00:00+01:00",
        status: "ACTIVE",
        competencies: [],
        competencyAudit: [],
        certificates: [],
        certificateAudit: [],
    }),
];

export function findStaff(id: string) {
    return STAFF_STUB.find(person => person.id === id) ?? null;
}

/** Active supervisors, for "Assign Supervisor". */
export const SUPERVISORS = STAFF_STUB.filter(
    person => person.role === "SUPERVISOR" && person.status === "ACTIVE",
);
