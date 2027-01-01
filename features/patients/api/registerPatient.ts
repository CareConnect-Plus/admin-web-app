import { patientsApi } from "@/features/patients/api/patientsApi";
import type {
    IntakeHealth,
    PatientCreated,
    PatientInput,
} from "@/features/patients/types";

export type Registered = PatientCreated & {
    /** The health answers that did not save, to add again by hand. */
    unsaved: string[];
};

/**
 * Adds a patient, then sends each health answer to the health profile, because
 * the add patient call does not take them (spec 0031). One that fails never
 * undoes the patient: its name comes back in `unsaved`. They go one at a time,
 * so the server never changes the same profile twice at once.
 */
export async function registerPatient(
    input: PatientInput,
    health: IntakeHealth,
): Promise<Registered> {
    const created = await patientsApi.create(input);
    const { id } = created.patient;
    const answers: [name: string, save: () => Promise<unknown>][] = [
        ...health.conditions.map((name): (typeof answers)[number] => [
            name,
            () => patientsApi.addHealthRecord(id, "conditions", { name }),
        ]),
        ...health.allergies.map((item): (typeof answers)[number] => [
            `${item.name} allergy`,
            () =>
                patientsApi.addHealthRecord(id, "allergies", {
                    name: item.name,
                    reaction: item.reaction,
                    severity: item.severity,
                    notes: item.notes || undefined,
                }),
        ]),
        ...health.medications.map((item): (typeof answers)[number] => [
            item.name,
            () =>
                patientsApi.addHealthRecord(id, "medications", {
                    name: item.name,
                    dosage: item.dosage,
                    frequency: item.frequency,
                    times: item.times,
                    daysOfWeek: item.days,
                }),
        ]),
    ];
    const unsaved: string[] = [];
    for (const [name, save] of answers) {
        try {
            await save();
        } catch {
            unsaved.push(name);
        }
    }
    return { ...created, unsaved };
}
