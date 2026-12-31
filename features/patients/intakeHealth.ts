import type {
    HealthProfile,
    IntakeHealth,
    Person,
} from "@/features/patients/types";

/** The parts of a health profile that the patient form edits. */
export const intakeOf = (health: HealthProfile): IntakeHealth => ({
    conditions: health.diagnoses.map(item => item.name),
    allergies: health.allergies.map(({ id, name, reaction, notes }) => ({
        id,
        name,
        reaction,
        notes,
    })),
    medications: health.medications.map(({ id, name, dosage, frequency }) => ({
        id,
        name,
        dosage,
        frequency,
    })),
});

/** The diagnoses for these condition names. One already recorded is kept. */
export const conditionRecords = (
    health: HealthProfile,
    names: readonly string[],
    at: string,
): HealthProfile["diagnoses"] =>
    names.map(
        name =>
            health.diagnoses.find(item => item.name === name) ?? {
                id: `dx-${name}`,
                name,
                author: "CLINICIAN",
                recordedAt: at,
                notes: "",
            },
    );

/**
 * The health profile after the patient form is saved. A record that did not
 * change keeps its author and date, and what the form does not ask for (a
 * severity, a dose time) stays as it was.
 */
export function applyIntake(
    health: HealthProfile,
    intake: IntakeHealth,
    by: Person,
    at: string,
): HealthProfile {
    if (JSON.stringify(intakeOf(health)) === JSON.stringify(intake))
        return health;

    const merge = <Input extends { id: string }, Item extends Input>(
        items: readonly Item[],
        inputs: readonly Input[],
        create: (input: Input) => Item,
    ): Item[] =>
        inputs.map(input => {
            const before = items.find(item => item.id === input.id);
            if (!before) return create(input);
            const keys = Object.keys(input) as (keyof Input)[];
            return keys.every(key => before[key] === input[key])
                ? before
                : { ...before, ...input, ...stamp };
        });
    const stamp = { author: "CLINICIAN" as const, recordedAt: at };

    const allergies = merge(health.allergies, intake.allergies, input => ({
        ...input,
        ...stamp,
        severity: null,
    }));
    return {
        ...health,
        diagnoses: conditionRecords(health, intake.conditions, at),
        allergies,
        medications: merge(health.medications, intake.medications, input => ({
            ...input,
            ...stamp,
            time: null,
            route: null,
            notes: "",
        })),
        // Nothing is left to compare once the allergy is gone.
        conflict: allergies.some(item => item.id === health.conflict?.allergyId)
            ? health.conflict
            : null,
        updatedAt: at,
        updatedBy: by,
    };
}
