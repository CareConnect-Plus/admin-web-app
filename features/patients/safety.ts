import { readTimes } from "@/features/patients/doses";
import type {
    CarePlanDetail,
    CarePlanInput,
    CarePlanVersion,
    HealthProfile,
    PatientDetail,
} from "@/features/patients/types";

/*
 * Checks that run just before a risky save (spec 0031 AC-18, AC-22). They are a
 * safety net: only the server can close the gap between the check and the save.
 */

/** A name or value to compare by: no case, no extra spaces. */
export const plain = (text: string | null | undefined) =>
    (text ?? "").trim().replace(/\s+/g, " ").toLowerCase();

/** ASSUMED: the API does not list its medication statuses. Others still count. */
const ENDED = ["ended", "stopped", "removed", "discontinued", "completed"];

export type PlanWarnings = {
    /** On the draft and already on the patient's list: may be given twice. */
    already: string[];
    /** Taken off the list earlier, and still on the draft. */
    returning: string[];
};

/**
 * What approving a draft would do to the medication list. Names on the plan it
 * replaces are not "already" there by mistake: its approval added them.
 */
export function planWarnings(
    draft: CarePlanInput["medications"],
    replaced: CarePlanInput["medications"],
    current: HealthProfile["medications"],
): PlanWarnings {
    const taken = new Set(
        current
            .filter(({ status }) => !ENDED.includes(plain(status)))
            .map(({ name }) => plain(name)),
    );
    const before = new Set((replaced ?? []).map(({ name }) => plain(name)));
    const names = new Map(
        (draft ?? []).flatMap(({ name }) =>
            name?.trim() ? [[plain(name), name.trim()] as const] : [],
        ),
    );
    const pick = (test: (key: string) => boolean) =>
        [...names].filter(([key]) => test(key)).map(([, name]) => name);
    return {
        already: pick(key => taken.has(key) && !before.has(key)),
        returning: pick(key => before.has(key) && !taken.has(key)),
    };
}

/** The draft is no longer the one the admin read. */
export const draftChanged = (seen: CarePlanDetail, now: CarePlanDetail) =>
    now.version.status !== "DRAFT" ||
    now.version.updatedAt !== seen.version.updatedAt ||
    JSON.stringify(now.plan) !== JSON.stringify(seen.plan);

/** `reload`: someone else's change makes saving impossible. */
export type Clash = "none" | "ask" | "reload";

const same = <T>(a: T, b: T, keys: readonly (keyof T)[]) =>
    keys.every(key => (a[key] ?? null) === (b[key] ?? null));

/** What the Edit Patient form sends. The NIN can only be compared masked. */
const PATIENT_FIELDS = [
    "fullName",
    "dateOfBirth",
    "gender",
    "address",
    "phone",
    "ninMasked",
    "emergencyContactName",
    "emergencyContactRelationship",
    "emergencyContactPhone",
    "supervisorId",
    "intakeNotes",
] as const satisfies readonly (keyof PatientDetail)[];

export function patientClash(opened: PatientDetail, now: PatientDetail): Clash {
    if (now.careStatus === "INACTIVE_CARE") return "reload";
    return same(opened, now, PATIENT_FIELDS) ? "none" : "ask";
}

/**
 * `opened` is the version the form started from, or null for a first plan.
 * `versions` are newest first, as the API lists them.
 */
export function planClash(
    opened: CarePlanVersion | null,
    versions: readonly CarePlanVersion[],
): Clash {
    const newest = versions.at(0);
    if (!opened) return newest ? "reload" : "none";
    const now = versions.find(({ id }) => id === opened.id);
    if (!now || now.status === "ENDED") return "reload";
    if (opened.status === "DRAFT") {
        if (now.status !== "DRAFT") return "reload";
        return same(opened, now, ["updatedAt"]) ? "none" : "ask";
    }
    if (newest?.status === "DRAFT") return "reload";
    return now.status === opened.status ? "none" : "ask";
}

const RECORD_FIELDS = [
    "name",
    "dosage",
    "route",
    "frequency",
    "doseTimes",
    "daysOfWeek",
    "instructions",
    "startDate",
    "endDate",
    "status",
    "reaction",
    "severity",
    "notes",
    "mobilityStatus",
    "cognitionStatus",
];

/** A medication, an allergy, or the mobility and cognition statuses. */
export function recordClash(
    opened: object | undefined,
    now: object | undefined,
): Clash {
    if (!now) return "reload";
    return same(
        (opened ?? {}) as Record<string, unknown>,
        now as Record<string, unknown>,
        RECORD_FIELDS,
    )
        ? "none"
        : "ask";
}

/** One key for the same medication, however its times are written. */
export const doseKey = (item: {
    name?: string | null;
    dosage?: string | null;
    frequency?: string | null;
    times?: readonly string[];
    doseTimes?: string | null;
}) =>
    [
        item.name,
        item.dosage,
        item.frequency,
        readTimes(item.times?.join(", ") ?? item.doseTimes ?? null)
            .sort()
            .join(","),
    ]
        .map(plain)
        .join("|");
