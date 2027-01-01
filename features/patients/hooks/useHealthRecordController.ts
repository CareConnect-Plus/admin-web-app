"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    daysProblem,
    frequencyOptions,
    takesDays,
    takesTimes,
    timesProblem,
} from "@/features/patients/doses";
import {
    COGNITION_LEVEL,
    MOBILITY_LEVEL,
    optionsOf,
    SEVERITY_LEVEL,
    styleOptions,
    textOptions,
    WEEKDAYS,
} from "@/features/patients/patientLabels";

export const TEXT_MAX = 100; // ASSUMED: no contract yet
export const NOTE_MAX = 1000; // ASSUMED:

export type RecordKind = "medication" | "allergy" | "mobility" | "cognition";

export type RecordField = {
    name: string;
    label: string;
    placeholder: string;
    /** `days` keeps its ticks as one text, "MON,THU". */
    type: "text" | "textarea" | "select" | "days";
    /** The message when it is empty. Left out for an optional field. */
    required?: string;
    options?: { value: string; label: string }[];
    hint?: string;
    /** Shows, and asks for, the field only when this holds. */
    when?: (values: RecordValues) => boolean;
    /** What else is wrong with a value, or null. */
    check?: (value: string, values: RecordValues) => string | null;
};
export type RecordValues = Record<string, string>;
export type RecordForm = {
    title: string;
    text: string;
    submit: string;
    fields: RecordField[];
};

const notes = (placeholder: string): RecordField => ({
    name: "notes",
    label: "Additional Notes (Optional)",
    placeholder,
    type: "textarea",
});
const REASON: RecordField = {
    name: "reason",
    label: "Reason for Update",
    placeholder: "Enter the reason for this update",
    type: "textarea",
    required: "Enter the reason for this update",
};
const MEDICATION: RecordField[] = [
    {
        name: "name",
        label: "Medication Name",
        placeholder: "e.g., Metformin",
        type: "text",
        required: "Enter the medication name",
    },
    {
        name: "dosage",
        label: "Dosage",
        placeholder: "e.g., 500mg",
        type: "text",
        required: "Enter the dosage",
    },
    {
        name: "frequency",
        label: "Frequency",
        placeholder: "Select frequency",
        type: "select",
        required: "Choose the frequency",
        options: textOptions(frequencyOptions(null)),
    },
    {
        name: "times",
        label: "Scheduled Time",
        placeholder: "e.g., 08:00, 20:00",
        hint: "24 hour times, with a comma between them.",
        type: "text",
        required: "Enter the scheduled time",
        when: ({ frequency }) => takesTimes(frequency),
        check: (value, { frequency }) => timesProblem(frequency, value),
    },
    {
        name: "days",
        label: "Days",
        placeholder: "",
        type: "days",
        required: "Choose the days",
        options: optionsOf(WEEKDAYS),
        when: ({ frequency }) => takesDays(frequency),
        check: (value, { frequency }) =>
            daysProblem(frequency, value.split(",").filter(Boolean)),
    },
];
const ALLERGY: RecordField[] = [
    {
        name: "name",
        label: "Allergy Name",
        placeholder: "e.g., Penicillin",
        type: "text",
        required: "Enter the allergy name",
    },
    {
        name: "reaction",
        label: "Reaction",
        placeholder: "e.g., Skin rash",
        type: "text",
        required: "Enter the reaction",
    },
    {
        name: "severity",
        label: "Severity",
        placeholder: "Select reaction severity",
        type: "select",
        required: "Choose the severity",
        options: optionsOf(SEVERITY_LEVEL),
    },
];

const MOBILITY: RecordField = {
    name: "mobility",
    label: "Mobility Status",
    placeholder: "Select mobility status",
    type: "select",
    required: "Choose the mobility status",
    options: styleOptions(MOBILITY_LEVEL),
};
const COGNITION: RecordField = {
    name: "cognition",
    label: "Cognitive Status",
    placeholder: "Select cognitive status",
    type: "select",
    required: "Choose the cognitive status",
    options: styleOptions(COGNITION_LEVEL),
};

/** The words and fields of each health profile dialog, to add and to update. */
const FORMS: Record<RecordKind, { add?: RecordForm; edit: RecordForm }> = {
    medication: {
        add: {
            title: "Add New Medication",
            text: "Enter the medication details to update the patient's health profile.",
            submit: "Save Medication",
            fields: [...MEDICATION, notes("Optional medication notes")],
        },
        edit: {
            title: "Update Medication",
            text: "Update the patient's medication and relevant clinical details.",
            submit: "Save Changes",
            fields: [...MEDICATION, REASON],
        },
    },
    allergy: {
        add: {
            title: "Add New Allergy",
            text: "Enter the patient's allergy details and any known reactions.",
            submit: "Save Allergy",
            fields: [...ALLERGY, notes("Add any relevant allergy information")],
        },
        edit: {
            title: "Update Allergy",
            text: "Update the patient's allergy information and any known reactions.",
            submit: "Save Changes",
            fields: [...ALLERGY, REASON],
        },
    },
    mobility: {
        edit: {
            title: "Update Mobility Status",
            text: "Update the patient's mobility level based on their current physical condition and support needs.",
            submit: "Save Changes",
            fields: [MOBILITY, REASON],
        },
    },
    cognition: {
        edit: {
            title: "Update Cognitive Status",
            text: "Update the patient's cognitive condition based on recent observations and assessment findings.",
            submit: "Save Changes",
            fields: [COGNITION, REASON],
        },
    },
};

/** The shorter dialogs on the patient form (Figma nodes 4676:103576 and 103596). */
export const INTAKE_FORMS: Record<"allergy" | "medication", RecordForm> = {
    allergy: {
        title: "Allergy Information",
        text: "Record any known allergies and the reactions they cause.",
        submit: "Save Allergy",
        fields: [...ALLERGY, notes("Add any relevant allergy information")],
    },
    medication: {
        title: "Medication List",
        text: "List anything the patient takes regularly, including over-the-counter and supplements.",
        submit: "Save Medication",
        fields: MEDICATION,
    },
};

/**
 * The dialog for one record. `askBoth` adds the other status to a mobility or
 * cognition update: the API saves the two together, so one that was never
 * recorded has to be chosen too.
 */
export function recordForm(
    kind: RecordKind,
    isNew: boolean,
    { askBoth = false }: { askBoth?: boolean } = {},
): RecordForm {
    const form = (isNew && FORMS[kind].add) || FORMS[kind].edit;
    if (!askBoth) return form;
    const [own, ...rest] = form.fields;
    return {
        ...form,
        fields: [own, kind === "mobility" ? COGNITION : MOBILITY, ...rest],
    };
}

const applies = (field: RecordField, values: RecordValues) =>
    !field.when || field.when(values);

/**
 * One health profile dialog's form. `initial` fills an update; leave it out to
 * add. `onSave` runs the request with trimmed values.
 */
export function useHealthRecordController({
    fields,
    initial,
    onSave,
}: {
    fields: RecordField[];
    initial?: RecordValues;
    onSave: (values: RecordValues) => Promise<void>;
}) {
    const formik = useFormik<RecordValues>({
        initialValues: Object.fromEntries(
            fields.map(field => [field.name, initial?.[field.name] ?? ""]),
        ),
        validationSchema: Yup.object(
            Object.fromEntries(
                fields.map(field => [
                    field.name,
                    Yup.string()
                        .nullable()
                        .test("field", function (value) {
                            const values = this.parent as RecordValues;
                            if (!applies(field, values)) return true;
                            const text = value?.trim() ?? "";
                            const message =
                                !text && field.required
                                    ? field.required
                                    : field.check?.(text, values);
                            return !message || this.createError({ message });
                        }),
                ]),
            ),
        ),
        onSubmit: values =>
            onSave(
                Object.fromEntries(
                    Object.entries(values).map(([name, value]) => [
                        name,
                        (value ?? "").trim(),
                    ]),
                ),
            ),
    });
    const filled = fields.every(
        field =>
            !field.required ||
            !applies(field, formik.values) ||
            formik.values[field.name]?.trim(),
    );
    return {
        formik,
        filled,
        shown: fields.filter(field => applies(field, formik.values)),
    };
}
