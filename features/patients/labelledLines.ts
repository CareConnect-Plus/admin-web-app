import {
    MANDATORY_TASKS,
    OPTIONAL_TASKS,
    SUGGESTED_TASKS,
} from "@/features/patients/patientLabels";
import type { CareTask } from "@/features/patients/types";

/*
 * Answers the API has no field for, kept as labelled lines at the end of a
 * note it does save (spec 0031, decided 2027-01-01).
 */

const join = (note: string, lines: string[]) =>
    [note.trim(), lines.join("\n")].filter(Boolean).join("\n\n");

/** The intake notes, then walking, mobility aids and medical information. */
export const withIntakeAnswers = (
    notes: string,
    answers: { canWalk: boolean; mobilityAids: string[]; medicalInfo: string },
) =>
    join(notes, [
        `Able to walk: ${answers.canWalk ? "Yes" : "No"}`,
        ...(answers.canWalk
            ? []
            : [`Mobility aids: ${answers.mobilityAids.join(", ")}`]),
        ...(answers.medicalInfo.trim()
            ? [`Medical information: ${answers.medicalInfo.trim()}`]
            : []),
    ]);

const TASKS = "Care tasks: ";
const TASK_NAMES: Record<CareTask, string> = {
    ...MANDATORY_TASKS,
    ...OPTIONAL_TASKS,
};

/** The personal care note, then the chosen care tasks. */
export const withCareTasks = (note: string, tasks: readonly CareTask[]) =>
    join(
        note,
        tasks.length > 0
            ? [TASKS + tasks.map(task => TASK_NAMES[task]).join(", ")]
            : [],
    );

/**
 * Takes the care tasks back out of a note. Only a last line this portal could
 * have written counts. Any other text stays in the note, so nothing is lost.
 */
export function readCareTasks(text: string | undefined): {
    note: string;
    tasks: CareTask[];
} {
    const note = text?.trim() ?? "";
    const lines = note.split("\n");
    const last = lines.at(-1) ?? "";
    if (!last.startsWith(TASKS)) return { note, tasks: [] };
    const names = last.slice(TASKS.length).split(", ");
    const tasks = SUGGESTED_TASKS.filter(task =>
        names.includes(TASK_NAMES[task]),
    );
    if (tasks.length !== names.length) return { note, tasks: [] };
    return { note: lines.slice(0, -1).join("\n").trim(), tasks };
}
