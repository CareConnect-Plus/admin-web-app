"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    COGNITION_LEVEL,
    MOBILITY_LEVEL,
    SEVERITY,
    styleOptions,
} from "@/features/patients/patientLabels";

export const TEXT_MAX = 100; // ASSUMED: no contract yet
export const NOTE_MAX = 1000; // ASSUMED:

export type RecordKind =
    "diagnosis" | "medication" | "allergy" | "mobility" | "cognition";

export type RecordField = {
    name: string;
    label: string;
    placeholder: string;
    type: "text" | "textarea" | "date" | "select";
    /** The message when it is empty. Left out for an optional field. */
    required?: string;
    options?: { value: string; label: string }[];
};
export type RecordValues = Record<string, string>;
type RecordForm = {
    title: string;
    text: string;
    submit: string;
    fields: RecordField[];
};

const NOTES: RecordField = {
    name: "notes",
    label: "Additional Notes (Optional)",
    placeholder: "Enter any additional information",
    type: "textarea",
};
const REASON: RecordField = {
    name: "reason",
    label: "Reason for Update",
    placeholder: "Enter the reason for this update",
    type: "textarea",
    required: "Enter the reason for this update",
};
const DIAGNOSIS: RecordField[] = [
    {
        name: "name",
        label: "Diagnosis Name",
        placeholder: "e.g., Hypertension",
        type: "text",
        required: "Enter the diagnosis name",
    },
    {
        name: "diagnosedOn",
        label: "Diagnosis Date (Optional)",
        placeholder: "Select diagnosis date",
        type: "date",
    },
];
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
        options: styleOptions(SEVERITY),
    },
];

/** The words and fields of each health profile dialog, to add and to update. */
const FORMS: Record<RecordKind, { add?: RecordForm; edit: RecordForm }> = {
    diagnosis: {
        add: {
            title: "Add New Diagnosis",
            text: "Enter the patient's diagnosis and any relevant clinical details.",
            submit: "Save Diagnosis",
            fields: [...DIAGNOSIS, NOTES],
        },
        edit: {
            title: "Update Diagnosis",
            text: "Update the patient's diagnosis and any relevant clinical details.",
            submit: "Save Changes",
            fields: [...DIAGNOSIS, REASON],
        },
    },
    medication: {
        add: {
            title: "Add New Medication",
            text: "Enter the medication details to update the patient's health profile.",
            submit: "Save Medication",
            fields: [...MEDICATION, NOTES],
        },
        edit: {
            title: "Update Medication",
            text: "Update the medication details in the patient's health profile.",
            submit: "Save Changes",
            fields: [...MEDICATION, REASON],
        },
    },
    allergy: {
        add: {
            title: "Add New Allergy",
            text: "Enter the patient's allergy details and any known reactions.",
            submit: "Save Allergy",
            fields: [...ALLERGY, NOTES],
        },
        edit: {
            title: "Update Allergy",
            text: "Update the patient's allergy details and any known reactions.",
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
