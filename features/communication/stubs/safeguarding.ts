/*
 * STUB: safeguarding flags until the communication endpoints exist (spec
 * 0015). Shapes follow the Figma Safeguarding Logs list and detail frames;
 * replace this module with the safeguarding queries.
 */

import {
    CLINICAL_MANAGER,
    type ClinicalPatient,
    type ClinicalPerson,
} from "@/features/communication/stubs/people";

export type SafeguardingStatus = "OPEN" | "UNDER_REVIEW" | "RESOLVED";

/** Where the concern was raised: an incident log, a message, or a visit note. */
export type FlagSourceKind = "INCIDENT" | "MESSAGE" | "VISIT";

export type FlagEvent = { title: string; at: string };

export type SafeguardingFlag = {
    /** SG-00042 */
    ref: string;
    status: SafeguardingStatus;
    patient: ClinicalPatient;
    source: { kind: FlagSourceKind; ref: string };
    visitRef: string;
    /** The carer who raised the concern. */
    raisedBy: ClinicalPerson;
    raisedAt: string;
    description: string;
    reviewNote: string | null;
    resolvedBy: ClinicalPerson | null;
    resolvedAt: string | null;
    /** Newest first. */
    events: FlagEvent[];
};

/** The card and detail label for each source. */
export const SOURCE_LABEL: Record<FlagSourceKind, string> = {
    INCIDENT: "Incident",
    MESSAGE: "Message",
    VISIT: "Visit",
};

/** ASSUMED: an unresolved flag older than this is overdue and alerts. */
export const SAFEGUARDING_THRESHOLD_HOURS = 48;

/** ASSUMED: the shortest review note Resolve Flag accepts, as incident sign off. */
export const REVIEW_NOTE_MIN = 20;
export const REVIEW_NOTE_MAX = 2000;

/** The time the stub is read at, so overdue counts stay stable. */
export const SAFEGUARDING_NOW = "2026-12-10T10:00:00+01:00"; // STUB: becomes Date.now()

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const deadlineOf = (flag: Pick<SafeguardingFlag, "raisedAt">) =>
    new Date(flag.raisedAt).getTime() + SAFEGUARDING_THRESHOLD_HOURS * HOUR;

/** Open or under review, and raised more than 48 hours before `now`. */
export function isOverdueFlag(
    flag: Pick<SafeguardingFlag, "status" | "raisedAt">,
    now: string = SAFEGUARDING_NOW,
) {
    return (
        flag.status !== "RESOLVED" && new Date(now).getTime() > deadlineOf(flag)
    );
}

/** Whole days past the 48 hour deadline, at least 1, for "Overdue 3 days". */
export function overdueDays(
    flag: Pick<SafeguardingFlag, "raisedAt">,
    now: string = SAFEGUARDING_NOW,
) {
    const late = new Date(now).getTime() - deadlineOf(flag);
    return Math.max(1, Math.floor(late / DAY));
}

/** "Incident raised by Sarah Eze", the first event of every flag. */
export function raisedEventTitle(kind: FlagSourceKind, carer: string) {
    return {
        INCIDENT: `Incident raised by ${carer}`,
        MESSAGE: `Message flagged by ${carer}`,
        VISIT: `Visit note flagged by ${carer}`,
    }[kind];
}

export const THRESHOLD_EVENT_TITLE = `${SAFEGUARDING_THRESHOLD_HOURS}-hour threshold exceeded · Alert sent`;

const iso = (ms: number) => new Date(ms).toISOString();

const CARERS: ClinicalPerson[] = [
    {
        name: "Tolu Adeyemi",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-1.jpg",
    }, // STUB:
    {
        name: "Ngozi Obi",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-2.jpg",
    }, // STUB:
    {
        name: "Femi Bakare",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-3.jpg",
    }, // STUB:
    {
        name: "Ada Okeke",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-4.jpg",
    }, // STUB:
    {
        name: "Bisi Lawal",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-1.jpg",
    }, // STUB:
    {
        name: "Emeka Obi",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-2.jpg",
    }, // STUB:
    {
        name: "Sarah Eze",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-3.jpg",
    }, // STUB:
];

const PATIENTS: ClinicalPatient[] = [
    { id: "pc-127", name: "Amara Okafor", code: "PC-000127" }, // STUB:
    { id: "pc-128", name: "Ibrahim Bello", code: "PC-000128" }, // STUB:
    { id: "pc-129", name: "Chidi Nwosu", code: "PC-000129" }, // STUB:
    { id: "pc-130", name: "Zainab Yusuf", code: "PC-000130" }, // STUB:
    { id: "pc-131", name: "Tunde Adebayo", code: "PC-000131" }, // STUB:
    { id: "pc-132", name: "Aisha Musa", code: "PC-000132" }, // STUB:
    { id: "pc-126", name: "Grace Eze", code: "PC-000126" }, // STUB:
];

const DESCRIPTIONS: Record<FlagSourceKind, string> = {
    INCIDENT:
        "Carer observed unexplained bruising during the visit and documented a concern for the patient’s safety. Clinical team notified immediately and the concern referred for safeguarding review.", // STUB:
    MESSAGE:
        "Patient said in a message that they feel unsafe when a family member visits. The carer flagged the conversation and the concern was referred for safeguarding review.", // STUB:
    VISIT: "Visit note records that the patient appeared withdrawn, had missed several meals and was reluctant to speak in front of a relative. Concern referred for safeguarding review.", // STUB:
};

export const REVIEW_NOTE_STUB =
    "Reviewed the concern and supporting incident report with the care team. Patient safety assessed and protective actions documented. Follow-up completed with the patient and care team; no outstanding actions identified. Resolution and supporting evidence recorded."; // STUB:

type Seed = [
    ref: string,
    status: SafeguardingStatus,
    kind: FlagSourceKind,
    sourceRef: string,
    patient: number,
    carer: number,
    raisedAt: string,
    visitRef: string,
];

// STUB: the first six are the Figma list's first page, in its order.
// prettier-ignore
const SEEDS: Seed[] = [
    ["SG-00043", "OPEN", "INCIDENT", "INC-00127", 0, 0, "2026-12-05T08:15:00+01:00", "VST-002838"], // STUB:
    ["SG-00044", "OPEN", "MESSAGE", "#MSG-8824", 1, 1, "2026-12-09T14:40:00+01:00", "VST-002845"], // STUB:
    ["SG-00045", "UNDER_REVIEW", "INCIDENT", "INC-00129", 2, 2, "2026-12-05T07:45:00+01:00", "VST-002833"], // STUB:
    ["SG-00046", "RESOLVED", "VISIT", "VIS-00089", 3, 3, "2026-12-04T09:10:00+01:00", "VST-002829"], // STUB:
    ["SG-00047", "UNDER_REVIEW", "MESSAGE", "#MSG-8831", 4, 4, "2026-12-09T11:20:00+01:00", "VST-002846"], // STUB:
    ["SG-00048", "RESOLVED", "MESSAGE", "#MSG-8817", 5, 5, "2026-12-04T13:05:00+01:00", "VST-002830"], // STUB:
    ["SG-00049", "OPEN", "VISIT", "VIS-00094", 1, 3, "2026-12-10T07:30:00+01:00", "VST-002851"], // STUB:
    ["SG-00050", "RESOLVED", "INCIDENT", "INC-00120", 4, 0, "2026-12-01T10:05:00+01:00", "VST-002812"], // STUB:
    ["SG-00051", "RESOLVED", "MESSAGE", "#MSG-8790", 2, 5, "2026-11-28T16:20:00+01:00", "VST-002801"], // STUB:
    ["SG-00052", "UNDER_REVIEW", "VISIT", "VIS-00092", 5, 2, "2026-12-08T15:10:00+01:00", "VST-002843"], // STUB:
    ["SG-00053", "RESOLVED", "VISIT", "VIS-00081", 0, 4, "2026-11-26T12:40:00+01:00", "VST-002794"], // STUB:
    ["SG-00042", "OPEN", "INCIDENT", "INC-00126", 6, 6, "2026-12-05T08:42:00+01:00", "VST-002841"], // STUB:
    ["SG-00041", "RESOLVED", "INCIDENT", "INC-00118", 3, 1, "2026-11-24T09:55:00+01:00", "VST-002788"], // STUB:
];

/**
 * One flag with its event log, oldest event built first then reversed:
 * raised, the threshold alert if it passed before resolution, the review,
 * the sign off.
 */
function flagFrom([
    ref,
    status,
    kind,
    sourceRef,
    patient,
    carer,
    raisedAt,
    visitRef,
]: Seed): SafeguardingFlag {
    const raised = new Date(raisedAt).getTime();
    const raisedBy = CARERS[carer];
    const resolved = status === "RESOLVED";
    // STUB: reviews start 3 hours after a flag is raised and end 26 hours later.
    const reviewAt = raised + 3 * HOUR;
    const resolvedAt = resolved ? raised + 29 * HOUR : null;

    const events: FlagEvent[] = [
        { title: raisedEventTitle(kind, raisedBy.name), at: iso(raised) },
    ];
    const deadline = deadlineOf({ raisedAt });
    const until = resolvedAt ?? new Date(SAFEGUARDING_NOW).getTime();
    if (until > deadline) {
        events.push({
            title: THRESHOLD_EVENT_TITLE,
            at: iso(deadline + 60_000),
        });
    }
    if (status !== "OPEN") {
        events.push({
            title: `Marked under review by ${CLINICAL_MANAGER.name}`,
            at: iso(reviewAt),
        });
    }
    if (resolvedAt !== null) {
        events.push({
            title: `Resolved by ${CLINICAL_MANAGER.name}`,
            at: iso(resolvedAt),
        });
    }
    events.sort((a, b) => b.at.localeCompare(a.at));

    return {
        ref,
        status,
        patient: PATIENTS[patient],
        source: { kind, ref: sourceRef },
        visitRef,
        raisedBy,
        raisedAt,
        description: DESCRIPTIONS[kind],
        reviewNote: resolved ? REVIEW_NOTE_STUB : null,
        resolvedBy: resolved ? CLINICAL_MANAGER : null,
        resolvedAt: resolvedAt === null ? null : iso(resolvedAt),
        events,
    };
}

export const SAFEGUARDING_STUB: SafeguardingFlag[] = SEEDS.map(flagFrom); // STUB: becomes the flags query

export const findFlag = (ref: string) =>
    SAFEGUARDING_STUB.find(flag => flag.ref === ref); // STUB: becomes the flag query
