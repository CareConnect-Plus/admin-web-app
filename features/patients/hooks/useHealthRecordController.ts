"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    COGNITION_LEVEL,
    MOBILITY_LEVEL,
    optionsOf,
    SEVERITY_LEVEL,
    styleOptions,
} from "@/features/patients/patientLabels";

export const TEXT_MAX = 100; // ASSUMED: no contract yet
export const NOTE_MAX = 1000; // ASSUMED:

export type RecordKind = "medication" | "allergy" | "mobility" | "cognition";

export type RecordField = {
    name: string;
    label: string;
    placeholder: string;
    type: "text" | "textarea" | "select";
    /** The message when it is empty. Left out for an optional field. */
    required?: string;
    options?: { value: string; label: string }[];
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
        placeholder: "e.g., Once daily, Twice daily",
        type: "text",
        required: "Enter the frequency",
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
            fields: [
                {
                    name: "level",
                    label: "Mobility Status",
                    placeholder: "Select mobility status",
                    type: "select",
                    required: "Choose the mobility status",
                    options: styleOptions(MOBILITY_LEVEL),
                },
                REASON,
            ],
        },
    },
    cognition: {
        edit: {
            title: "Update Cognitive Status",
            text: "Update the patient's cognitive condition based on recent observations and assessment findings.",
            submit: "Save Changes",
            fields: [
                {
                    name: "level",
                    label: "Cognitive Status",
                    placeholder: "Select cognitive status",
                    type: "select",
                    required: "Choose the cognitive status",
                    options: styleOptions(COGNITION_LEVEL),
                },
                REASON,
            ],
        },
    },
};

/** The shorter dialogs on the patient form (Figma nodes 4676:103576 and 103596). */
export const INTAKE_FORMS: Record<"allergy" | "medication", RecordForm> = {
    allergy: {
        title: "Allergy Information",
        text: "Record any known allergies and the reactions they cause.",
        submit: "Save Allergy",
        fields: [
            ...ALLERGY.filter(field => field.name !== "severity"),
            notes("Add any relevant allergy information"),
        ],
    },
    medication: {
        title: "Medication List",
        text: "List anything the patient takes regularly, including over-the-counter and supplements.",
        submit: "Save Medication",
        fields: MEDICATION,
    },
};

export const recordForm = (kind: RecordKind, isNew: boolean) =>
    (isNew && FORMS[kind].add) || FORMS[kind].edit;

/**
 * One health profile dialog's form. `initial` fills an update; leave it out to
 * add. `onSave` runs the (stubbed) request with trimmed values.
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
                    field.required
                        ? Yup.string().trim().required(field.required)
                        : Yup.string().nullable(),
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
        field => !field.required || formik.values[field.name]?.trim(),
    );
    return { formik, filled };
}
