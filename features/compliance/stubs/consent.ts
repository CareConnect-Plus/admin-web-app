/*
 * STUB: the consent audit log until the compliance endpoints exist (spec
 * 0013). Shapes follow the Figma Consent Audit Log and NDPR Consent Record
 * frames; replace this module with the consent queries.
 */

export type ConsentEventStatus = "GRANTED" | "WITHDRAWN";
export type ConsentType = "CARE" | "NDPR_DATA_SHARING" | "DEVICE_DATA";
export type ConsentMethod = "DIGITAL" | "IN_PERSON";
export type ConsentSource = "PATIENT_APP" | "FAMILY_PORTAL" | "CARER_APP";
export type PatientCareStatus = "ACTIVE" | "DISCHARGED";

export type ConsentEvent = {
    id: string;
    /** CONS-0001284 */
    reference: string;
    status: ConsentEventStatus;
    type: ConsentType;
    /** ISO date and time. */
    recordedAt: string;
    patient: {
        name: string;
        /** PC-000128 */
        code: string;
        careStatus: PatientCareStatus;
        /** ISO date, once discharged. */
        dischargedAt: string | null;
    };
    /** Who granted or withdrew it, and how they relate to the patient. */
    actor: { name: string; relationship: string };
    method: ConsentMethod;
    source: ConsentSource;
    /** How the grant or withdrawal was verified and captured. */
    proof: string;
};

export const CONSENT_TYPES: Record<ConsentType, string> = {
    CARE: "Care Consent",
    NDPR_DATA_SHARING: "NDPR Data Sharing Consent",
    DEVICE_DATA: "Device/Data Integration",
};

export const CONSENT_METHODS: Record<ConsentMethod, string> = {
    DIGITAL: "Digital",
    IN_PERSON: "In-person",
};

export const CONSENT_SOURCES: Record<ConsentSource, string> = {
    PATIENT_APP: "Patient App",
    FAMILY_PORTAL: "Family Portal",
    CARER_APP: "Carer App",
};

export const CONSENT_TYPE_KEYS = Object.keys(CONSENT_TYPES) as ConsentType[];
export const CONSENT_METHOD_KEYS = Object.keys(
    CONSENT_METHODS,
) as ConsentMethod[];

/** ASSUMED: NDPR retention, 7 years after discharge (spec 0013). */
export const RETENTION_YEARS = 7;

// STUB: eleven events, newest first, as the Figma totals (8 granted, 3 withdrawn).
export const CONSENT_EVENTS_STUB: ConsentEvent[] = [
    {
        id: "cons-1290",
        reference: "CONS-0001290",
        status: "GRANTED",
        type: "DEVICE_DATA",
        recordedAt: "2026-12-16T20:11:00+01:00",
        patient: {
            name: "Amina Okafor",
            code: "PC-000128",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Amina Okafor", relationship: "Self" },
        method: "DIGITAL",
        source: "PATIENT_APP",
        proof: "Verified OTP Consent • Patient App (Ref: #NDPR-GR-290)",
    },
    {
        id: "cons-1289",
        reference: "CONS-0001289",
        status: "GRANTED",
        type: "NDPR_DATA_SHARING",
        recordedAt: "2026-11-06T17:42:00+01:00",
        patient: {
            name: "Oluwole Adeyemi",
            code: "PC-000127",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Grace Adeyemi", relationship: "Spouse" },
        method: "IN_PERSON",
        source: "CARER_APP",
        proof: "Signed paper form, witnessed by carer Sarah Eze (Ref: #NDPR-GR-289)",
    },
    {
        id: "cons-1284",
        reference: "CONS-0001284",
        status: "GRANTED",
        type: "CARE",
        recordedAt: "2026-10-20T10:00:00+01:00",
        patient: {
            name: "Grace Eze",
            code: "PC-000126",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Grace Eze", relationship: "Self" },
        method: "DIGITAL",
        source: "PATIENT_APP",
        proof: "Verified OTP Consent • Patient App (Ref: #NDPR-GR-284)",
    },
    {
        id: "cons-1281",
        reference: "CONS-0001281",
        status: "WITHDRAWN",
        type: "DEVICE_DATA",
        recordedAt: "2026-10-14T07:12:00+01:00",
        patient: {
            name: "Musa Ibrahim",
            code: "PC-000125",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Usman Ibrahim", relationship: "Son" },
        method: "DIGITAL",
        source: "FAMILY_PORTAL",
        proof: "Verified OTP Revocation • Family Portal (Ref: #NDPR-WD-209)",
    },
    {
        id: "cons-1277",
        reference: "CONS-0001277",
        status: "WITHDRAWN",
        type: "CARE",
        recordedAt: "2026-09-12T09:21:00+01:00",
        patient: {
            name: "Ngozi Nwosu",
            code: "PC-000124",
            careStatus: "DISCHARGED",
            dischargedAt: "2026-09-30",
        },
        actor: { name: "Amara Nwosu", relationship: "Daughter" },
        method: "DIGITAL",
        source: "FAMILY_PORTAL",
        proof: "Verified OTP Revocation • Family Portal (Ref: #NDPR-WD-204)",
    },
    {
        id: "cons-1270",
        reference: "CONS-0001270",
        status: "GRANTED",
        type: "NDPR_DATA_SHARING",
        recordedAt: "2026-08-28T14:35:00+01:00",
        patient: {
            name: "Ngozi Nwosu",
            code: "PC-000124",
            careStatus: "DISCHARGED",
            dischargedAt: "2026-09-30",
        },
        actor: { name: "Amara Nwosu", relationship: "Daughter" },
        method: "DIGITAL",
        source: "FAMILY_PORTAL",
        proof: "Verified OTP Consent • Family Portal (Ref: #NDPR-GR-270)",
    },
    {
        id: "cons-1264",
        reference: "CONS-0001264",
        status: "GRANTED",
        type: "CARE",
        recordedAt: "2026-08-03T11:05:00+01:00",
        patient: {
            name: "Musa Ibrahim",
            code: "PC-000125",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Usman Ibrahim", relationship: "Son" },
        method: "IN_PERSON",
        source: "CARER_APP",
        proof: "Signed paper form, witnessed by carer Mercy Asuquo (Ref: #NDPR-GR-264)",
    },
    {
        id: "cons-1259",
        reference: "CONS-0001259",
        status: "WITHDRAWN",
        type: "NDPR_DATA_SHARING",
        recordedAt: "2026-07-19T16:48:00+01:00",
        patient: {
            name: "Bola Akande",
            code: "PC-000122",
            careStatus: "DISCHARGED",
            dischargedAt: "2026-07-31",
        },
        actor: { name: "Bola Akande", relationship: "Self" },
        method: "DIGITAL",
        source: "PATIENT_APP",
        proof: "Verified OTP Revocation • Patient App (Ref: #NDPR-WD-198)",
    },
    {
        id: "cons-1251",
        reference: "CONS-0001251",
        status: "GRANTED",
        type: "DEVICE_DATA",
        recordedAt: "2026-07-02T08:30:00+01:00",
        patient: {
            name: "Grace Eze",
            code: "PC-000126",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Chinedu Eze", relationship: "Son" },
        method: "DIGITAL",
        source: "FAMILY_PORTAL",
        proof: "Verified OTP Consent • Family Portal (Ref: #NDPR-GR-251)",
    },
    {
        id: "cons-1246",
        reference: "CONS-0001246",
        status: "GRANTED",
        type: "CARE",
        recordedAt: "2026-06-21T12:15:00+01:00",
        patient: {
            name: "Bola Akande",
            code: "PC-000122",
            careStatus: "DISCHARGED",
            dischargedAt: "2026-07-31",
        },
        actor: { name: "Bola Akande", relationship: "Self" },
        method: "IN_PERSON",
        source: "CARER_APP",
        proof: "Signed paper form, witnessed by carer Esther Taiwo (Ref: #NDPR-GR-246)",
    },
    {
        id: "cons-1240",
        reference: "CONS-0001240",
        status: "GRANTED",
        type: "NDPR_DATA_SHARING",
        recordedAt: "2026-06-04T09:50:00+01:00",
        patient: {
            name: "Amina Okafor",
            code: "PC-000128",
            careStatus: "ACTIVE",
            dischargedAt: null,
        },
        actor: { name: "Amina Okafor", relationship: "Self" },
        method: "DIGITAL",
        source: "PATIENT_APP",
        proof: "Verified OTP Consent • Patient App (Ref: #NDPR-GR-240)",
    },
];
