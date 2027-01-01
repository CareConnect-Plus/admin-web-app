import { patientsApi } from "@/features/patients/api/patientsApi";
import { doseKey, plain } from "@/features/patients/safety";
import type {
    HealthProfile,
    IntakeHealth,
    PatientCreated,
    PatientInput,
} from "@/features/patients/types";

/** One health answer from the Add Patient form, and how to save it. */
export type HealthAnswer = {
    label: string;
    /** The same for an answer and the record it becomes. */
    key: string;
    save: (patientId: string) => Promise<unknown>;
};
export type Answers = { saved: HealthAnswer[]; unsaved: HealthAnswer[] };
export type Registered = PatientCreated & Answers;

const KEYS = {
    conditions: (item: { name: string }) => `condition|${plain(item.name)}`,
    allergies: (item: { name: string }) => `allergy|${plain(item.name)}`,
    medications: (item: Parameters<typeof doseKey>[0]) =>
        `medication|${doseKey(item)}`,
};

const answersOf = (health: IntakeHealth): HealthAnswer[] => [
    ...health.conditions.map(name => ({
        label: name,
        key: KEYS.conditions({ name }),
        save: (id: string) =>
            patientsApi.addHealthRecord(id, "conditions", { name }),
    })),
    ...health.allergies.map(item => ({
        label: `${item.name} allergy`,
        key: KEYS.allergies(item),
        save: (id: string) =>
            patientsApi.addHealthRecord(id, "allergies", {
                name: item.name,
                reaction: item.reaction,
                severity: item.severity,
                notes: item.notes || undefined,
            }),
    })),
    ...health.medications.map(item => ({
        label: [item.name, item.dosage].filter(Boolean).join(" "),
        key: KEYS.medications(item),
        save: (id: string) =>
            patientsApi.addHealthRecord(id, "medications", {
                name: item.name,
                dosage: item.dosage,
                frequency: item.frequency,
                times: item.times,
                daysOfWeek: item.days,
            }),
    })),
];

/** One at a time, so the server never changes the same profile twice at once. */
async function saveAnswers(
    patientId: string,
    answers: readonly HealthAnswer[],
): Promise<Answers> {
    const result: Answers = { saved: [], unsaved: [] };
    for (const answer of answers) {
        try {
            await answer.save(patientId);
            result.saved.push(answer);
        } catch {
            result.unsaved.push(answer);
        }
    }
    return result;
}

/**
 * Adds a patient, then sends each health answer to the health profile, because
 * the add patient call does not take them (spec 0031). One that fails never
 * undoes the patient: it comes back in `unsaved`, for `retryAnswers`.
 */
export async function registerPatient(
    input: PatientInput,
    health: IntakeHealth,
): Promise<Registered> {
    const created = await patientsApi.create(input);
    const answers = await saveAnswers(created.patient.id, answersOf(health));
    return { ...created, ...answers };
}

/** The records on the profile that no answer in `saved` accounts for. */
function unclaimed(profile: HealthProfile, saved: readonly HealthAnswer[]) {
    const keys = [
        ...profile.conditions.map(KEYS.conditions),
        ...profile.allergies.map(KEYS.allergies),
        ...profile.medications.map(KEYS.medications),
    ];
    for (const { key } of saved) {
        const index = keys.indexOf(key);
        if (index !== -1) keys.splice(index, 1);
    }
    return keys;
}

/**
 * Sends the unsaved answers again. A save that timed out may still have worked,
 * so it reads the profile first and skips those (AC-23). When that read fails
 * it throws, and nothing is sent.
 */
export async function retryAnswers(
    patientId: string,
    { saved, unsaved }: Answers,
): Promise<Answers> {
    const found = unclaimed(await patientsApi.health(patientId), saved);
    const done = [...saved];
    const missing = unsaved.filter(answer => {
        const index = found.indexOf(answer.key);
        if (index === -1) return true;
        found.splice(index, 1);
        done.push(answer);
        return false;
    });
    const result = await saveAnswers(patientId, missing);
    return { saved: [...done, ...result.saved], unsaved: result.unsaved };
}
