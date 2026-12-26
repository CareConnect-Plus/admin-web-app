/*
 * Placeholder incidents raised during visits. No endpoint serves these yet,
 * so every value is a stub (spec 0011).
 */

import {
    CARERS,
    CLINICAL_MANAGER,
    CLINICAL_PATIENTS,
    type ClinicalPatient,
    type ClinicalPerson,
} from "@/features/clinical/stubs/people";

export type IncidentStatus = "OPEN" | "UNDER_REVIEW" | "RESOLVED";
export type IncidentSeverity = "HIGH" | "MEDIUM" | "LOW";

export type IncidentAttachment = {
    name: string;
    url: string;
    uploadedBy: string;
    uploadedAt: string;
};

export type IncidentAudit = { title: string; at: string };

export type Incident = {
    ref: string;
    status: IncidentStatus;
    severity: IncidentSeverity;
    type: string;
    patient: ClinicalPatient;
    visitRef: string;
    raisedBy: ClinicalPerson;
    raisedAt: string;
    description: string;
    attachments: IncidentAttachment[];
    safeguardingFlagged: boolean;
    reviewNote: string | null;
    signedOffBy: ClinicalPerson | null;
    signedOffAt: string | null;
    audit: IncidentAudit[];
};

/** ASSUMED: an unresolved incident older than this is flagged on the list. */
export const INCIDENT_THRESHOLD_HOURS = 48;

/** ASSUMED: the shortest review note a sign off accepts. */
export const SIGN_OFF_NOTE_MIN = 20;
export const SIGN_OFF_NOTE_MAX = 2000;

/** The time the stub list is read at, so the 48 hour count stays stable. */
export const INCIDENTS_NOW = "2026-12-10T10:00:00+01:00"; // STUB: becomes Date.now()

const DESCRIPTION =
    "Patient lost balance while transferring from the bed to a chair during the morning visit. Carer assisted the patient safely, checked for injury and contacted the clinical team."; // STUB:

const REVIEW_NOTE =
    "Reviewed the visit report and spoke with Sarah Eze. Patient assessed after the fall; no injury identified. Family and GP informed. Falls risk assessment and care plan updated. Follow-up completed; no further action required."; // STUB:

type Seed = [
    ref: string,
    status: IncidentStatus,
    severity: IncidentSeverity,
    type: string,
    patient: number,
    visitRef: string,
    carer: number,
    raisedAt: string,
];

const SEEDS: Seed[] = [
    [
        "INC-00128",
        "OPEN",
        "HIGH",
        "Patient fall",
        5,
        "VST-002841",
        4,
        "2026-12-08T09:24:00+01:00",
    ], // STUB:
    [
        "INC-00127",
        "RESOLVED",
        "LOW",
        "Medication error",
        1,
        "VST-002836",
        1,
        "2026-12-07T09:30:00+01:00",
    ], // STUB:
    [
        "INC-00126",
        "OPEN",
        "HIGH",
        "Injury",
        2,
        "VST-002821",
        3,
        "2026-12-07T08:10:00+01:00",
    ], // STUB:
    [
        "INC-00125",
        "UNDER_REVIEW",
        "MEDIUM",
        "Injury",
        3,
        "VST-002818",
        5,
        "2026-12-06T14:45:00+01:00",
    ], // STUB:
    [
        "INC-00124",
        "UNDER_REVIEW",
        "MEDIUM",
        "Missed medication",
        3,
        "VST-002810",
        0,
        "2026-12-09T11:20:00+01:00",
    ], // STUB:
    [
        "INC-00123",
        "RESOLVED",
        "LOW",
        "Equipment fault",
        3,
        "VST-002804",
        4,
        "2026-12-05T16:05:00+01:00",
    ], // STUB:
    [
        "INC-00122",
        "RESOLVED",
        "MEDIUM",
        "Behavioural concern",
        0,
        "VST-002799",
        2,
        "2026-12-04T10:15:00+01:00",
    ], // STUB:
];

function auditFor(
    status: IncidentStatus,
    raisedBy: string,
    raisedAt: string,
): IncidentAudit[] {
    const log: IncidentAudit[] = [
        { title: `Incident raised by ${raisedBy}`, at: raisedAt },
    ];
    if (status === "OPEN") return log;
    log.unshift({
        title: `Review started by ${CLINICAL_MANAGER.name}`,
        at: raisedAt,
    }); // STUB:
    if (status === "RESOLVED") {
        log.unshift({
            title: `Signed off by ${CLINICAL_MANAGER.name}`,
            at: signedOffAt(raisedAt),
        }); // STUB:
    }
    return log;
}

/** Five hours after it was raised, for the resolved stubs. */
const signedOffAt = (raisedAt: string) =>
    new Date(new Date(raisedAt).getTime() + 5 * 3_600_000).toISOString();

export const INCIDENTS_STUB: Incident[] = SEEDS.map(
    ([ref, status, severity, type, patient, visitRef, carer, raisedAt]) => {
        const raisedBy = CARERS[carer];
        return {
            ref,
            status,
            severity,
            type,
            patient: CLINICAL_PATIENTS[patient],
            visitRef,
            raisedBy,
            raisedAt,
            description: DESCRIPTION,
            attachments: [
                {
                    name: "incident_photo_001.jpg",
                    url: "/stub/incidents/incident-photo-001.jpg",
                    uploadedBy: raisedBy.name,
                    uploadedAt: raisedAt,
                }, // STUB:
            ],
            safeguardingFlagged: false, // STUB:
            reviewNote: status === "OPEN" ? null : REVIEW_NOTE,
            signedOffBy: status === "RESOLVED" ? CLINICAL_MANAGER : null,
            signedOffAt: status === "RESOLVED" ? signedOffAt(raisedAt) : null,
            audit: auditFor(status, raisedBy.name, raisedAt),
        };
    },
);

export const findIncident = (ref: string) =>
    INCIDENTS_STUB.find(i => i.ref === ref);

/** Unresolved and older than the 48 hour threshold at `now`. */
export const isOverdueIncident = (i: Incident, now: string) =>
    i.status !== "RESOLVED" &&
    new Date(now).getTime() - new Date(i.raisedAt).getTime() >
        INCIDENT_THRESHOLD_HOURS * 3_600_000;
