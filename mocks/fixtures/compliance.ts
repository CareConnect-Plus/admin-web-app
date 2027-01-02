import type {
    ConsentMethod,
    ConsentRecord,
    ReportRun,
} from "@/features/compliance/types";

/*
 * STUB: made up consents and reports for the mock `compliance` group (spec
 * 0013). Names and codes follow the Figma Consent Audit Log.
 */

export type MockCompliance = {
    /** Newest first. */
    consents: ConsentRecord[];
    /** Newest first. */
    reports: ReportRun[];
};

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** The id of the event CONS-000`n`. */
export const mockConsentId = (n: number) => uuid(6, n);
export const mockReportId = (n: number) => uuid(7, n);

const CATEGORY: Record<string, string> = {
    CARE: "Care Consent",
    NDPR_DATA_SHARING: "NDPR Data Sharing Consent",
    DEVICE_DATA_INTEGRATION: "Device/Data Integration",
};

const consent = (
    n: number,
    at: string,
    event: ConsentRecord["event"]["event"],
    code: string,
    [patientName, patientNumber]: readonly [string, number],
    [by, relationship]: readonly [string, string],
    method: ConsentMethod,
    more: Partial<Omit<ConsentRecord, "event">> & {
        status?: ConsentRecord["event"]["status"];
    } = {},
): ConsentRecord => {
    const { status, ...record } = more;
    return {
        event: {
            id: mockConsentId(n),
            reference: `CONS-000${n}`,
            patientId: uuid(1, patientNumber),
            patientName,
            patientCode: `PC-000${patientNumber}`,
            at,
            code,
            category: CATEGORY[code],
            event,
            by,
            relationship,
            method,
            status: status ?? (event === "GRANTED" ? "ACTIVE" : "WITHDRAWN"),
        },
        version: "v2.1",
        reason: null,
        processedBy: "Chidinma Eze",
        careStatus: "CARE_ACTIVE",
        retentionYearsAfterDischarge: 7,
        ...record,
    };
};

const AMINA = ["Amina Okafor", 128] as const;
const OLUWOLE = ["Oluwole Adeyemi", 127] as const;
const GRACE = ["Grace Eze", 126] as const;
const MUSA = ["Musa Ibrahim", 125] as const;
const NGOZI = ["Ngozi Nwosu", 124] as const;
const BOLA = ["Bola Akande", 122] as const;
const DISCHARGED = { careStatus: "DISCHARGED" } as const;
const DEVICE = "DEVICE_DATA_INTEGRATION";
const SHARING = "NDPR_DATA_SHARING";

/** Eleven events: 8 granted, 3 withdrawn, as in the Figma. */
// prettier-ignore
const seedConsents = (): ConsentRecord[] => [
    consent(1290, "2026-12-16T19:11:00Z", "GRANTED", DEVICE, AMINA, ["Amina Okafor", "Self"], "DIGITAL"),
    consent(1289, "2026-11-06T16:42:00Z", "GRANTED", SHARING, OLUWOLE, ["Grace Adeyemi", "Spouse"], "IN_PERSON", { status: "PENDING_REVIEW" }),
    consent(1284, "2026-10-20T09:00:00Z", "GRANTED", "CARE", GRACE, ["Grace Eze", "Self"], "DIGITAL"),
    consent(1281, "2026-10-14T06:12:00Z", "WITHDRAWN", DEVICE, MUSA, ["Usman Ibrahim", "Son"], "DIGITAL", { reason: "No longer uses the device" }),
    consent(1277, "2026-09-12T08:21:00Z", "WITHDRAWN", "CARE", NGOZI, ["Amara Nwosu", "Daughter"], "DIGITAL", { ...DISCHARGED, reason: "Moved to another provider" }),
    consent(1270, "2026-08-28T13:35:00Z", "GRANTED", SHARING, NGOZI, ["Amara Nwosu", "Daughter"], "DIGITAL", DISCHARGED),
    consent(1264, "2026-08-03T10:05:00Z", "GRANTED", "CARE", MUSA, ["Usman Ibrahim", "Son"], "IN_PERSON"),
    consent(1259, "2026-07-19T15:48:00Z", "WITHDRAWN", SHARING, BOLA, ["Bola Akande", "Self"], "DIGITAL", DISCHARGED),
    consent(1251, "2026-07-02T07:30:00Z", "GRANTED", DEVICE, GRACE, ["Chinedu Eze", "Son"], "DIGITAL"),
    // Granted here, withdrawn later: the event and the status now differ.
    consent(1246, "2026-06-21T11:15:00Z", "GRANTED", SHARING, BOLA, ["Bola Akande", "Self"], "IN_PERSON", { ...DISCHARGED, status: "WITHDRAWN" }),
    consent(1240, "2026-06-04T08:50:00Z", "GRANTED", SHARING, AMINA, ["Amina Okafor", "Self"], "DIGITAL"),
];

const seedReports = (): ReportRun[] => [
    {
        id: mockReportId(2),
        generatedAt: "2026-12-11T15:05:00Z",
        generatedByName: "Chidinma Eze",
        scopes: ["CONSENT_EVENTS", "DATA_ACCESS_LOG", "INCIDENT_LOG"],
        periodStart: "2026-11-01",
        periodEnd: "2026-12-11",
        format: "PDF",
    },
    {
        id: mockReportId(1),
        generatedAt: "2026-12-11T12:20:00Z",
        generatedByName: "Kemi Balogun",
        scopes: ["CONSENT_EVENTS", "INCIDENT_LOG"],
        periodStart: "2026-11-01",
        periodEnd: "2026-12-11",
        format: "CSV",
    },
];

export const seedCompliance = (): MockCompliance => ({
    consents: seedConsents(),
    reports: seedReports(),
});
