"use client";

import { useFormik, type FormikProps } from "formik";
import * as Yup from "yup";

import { withIntakeAnswers } from "@/features/patients/labelledLines";
import { GENDERS, keyOf } from "@/features/patients/patientLabels";
import type {
    Gender,
    IntakeAllergy,
    IntakeHealth,
    IntakeMedication,
    PatientDetail,
    PatientInput,
} from "@/features/patients/types";
import { localPhone } from "@/features/tenants/hooks/useTenantFormController";
import { toApiClientError } from "@/lib/api/errors";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";

export const NAME_MAX = 60; // ASSUMED: no contract yet
export const EMAIL_MAX = 254;
export const ADDRESS_MAX = 200; // ASSUMED:
export const NOTES_MAX = 2000; // ASSUMED:
/** Longer on Edit, where the notes also hold the walking and medical answers. */
export const SAVED_NOTES_MAX = 5000; // ASSUMED:

type YesNo = "YES" | "NO";
export type PatientFormik = FormikProps<PatientFormValues>;
export type PatientFormValues = {
    firstName: string;
    lastName: string;
    birthDate: string | null;
    gender: Gender | null;
    /* The health answers, asked on Add only. */
    conditions: string[];
    canWalk: YesNo | null;
    mobilityAids: string[];
    hasAllergies: YesNo | null;
    allergies: IntakeAllergy[];
    medications: IntakeMedication[];
    medicalInfo: string;
    email: string;
    address: string;
    /** The part after +234. */
    phone: string;
    nin: string;
    contactName: string;
    relationship: string | null;
    contactPhone: string;
    supervisorId: string | null;
    notes: string;
};

/** The API can leave these empty, so an older record may not have them. */
const API_OPTIONAL = [
    "address",
    "phone",
    "contactPhone",
    "supervisorId",
    "notes",
] as const;
type Optional = (typeof API_OPTIONAL)[number] | "nin";

/** `optional` may stay empty: Edit never blocks on what the record lacks. */
const schemaFor = (editing: boolean, optional: readonly Optional[]) => {
    const text = (name: Optional, message: string) =>
        optional.includes(name)
            ? Yup.string().nullable()
            : Yup.string().trim().nullable().required(message);
    const phone = (name: Optional, message: string) =>
        text(name, message).test(
            "digits",
            "Enter 10 digits",
            value => !value || localPhone(value).length === 10,
        );
    const personal = {
        firstName: Yup.string().trim().required("Enter the first name"),
        lastName: Yup.string().trim().required("Enter the last name"),
        birthDate: Yup.string()
            .nullable()
            .required("Choose the date of birth")
            .test(
                "past",
                "Date of birth cannot be in the future",
                value => !value || value <= toIsoDate(new Date()),
            ),
        gender: Yup.string().nullable().required("Choose a gender"),
        email: Yup.string()
            .trim()
            .required("Enter the email address")
            .email("Enter an email address like name@example.com"),
        address: text("address", "Enter the home address"),
        phone: phone("phone", "Enter the phone number"),
        nin: text("nin", "Enter the NIN").test(
            "digits",
            "NIN must contain exactly 11 digits.",
            value => !value || /^\d{11}$/.test(value.replace(/\s/g, "")),
        ),
        contactName: Yup.string()
            .trim()
            .required("Enter the contact's full name"),
        relationship: Yup.string()
            .nullable()
            .required("Choose the relationship"),
        contactPhone: phone("contactPhone", "Enter the contact's phone number"),
        supervisorId: text("supervisorId", "Choose a supervisor"),
        notes: text("notes", "Enter the initial assessment notes"),
    };
    if (editing) return Yup.object(personal);
    return Yup.object({
        ...personal,
        conditions: Yup.array().min(1, "Choose at least one condition"),
        canWalk: Yup.string().nullable().required("Choose yes or no"),
        mobilityAids: Yup.array().when("canWalk", {
            is: "NO",
            then: list => list.min(1, "Choose the mobility aid"),
        }),
        hasAllergies: Yup.string().nullable().required("Choose yes or no"),
        allergies: Yup.array().when("hasAllergies", {
            is: "YES",
            then: list => list.min(1, "Add at least one allergy"),
        }),
    });
};

/** Where each refusal belongs on the form. */
const ERROR_FIELD: Record<string, keyof PatientFormValues> = {
    EMAIL_IN_USE: "email",
    EMAIL_LOCKED: "email",
    INVALID_NIN: "nin",
    SUPERVISOR_NOT_FOUND: "supervisorId",
};

/**
 * The API sends one full name and takes two. ASSUMED: the last word is the last
 * name. The admin sees both on the form before saving.
 */
export function splitName(fullName: string | null) {
    const words = (fullName ?? "").trim().split(/\s+/);
    return {
        firstName: words.slice(0, -1).join(" ") || words[0],
        lastName: words.length > 1 ? (words.at(-1) ?? "") : "",
    };
}

const spaced = (value: string) =>
    localPhone(value).replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");

const wirePhone = (value: string) =>
    value.trim() ? `+234${localPhone(value)}` : undefined;

/**
 * Add New Patient, or Edit Patient when `patient` is given. `onSave` runs the
 * request with trimmed values. A refusal about one field shows beside it; any
 * other is a toast.
 */
export function usePatientFormController({
    patient,
    onSave,
}: {
    patient: PatientDetail | null;
    onSave: (input: PatientInput, health: IntakeHealth) => Promise<void>;
}) {
    const initialValues: PatientFormValues = {
        ...splitName(patient?.fullName ?? null),
        birthDate: patient?.dateOfBirth ?? null,
        gender: keyOf(GENDERS, patient?.gender),
        conditions: [],
        canWalk: null,
        mobilityAids: [],
        hasAllergies: null,
        allergies: [],
        medications: [],
        medicalInfo: "",
        email: patient?.email ?? "",
        address: patient?.address ?? "",
        phone: spaced(patient?.phone ?? ""),
        nin: "",
        contactName: patient?.emergencyContactName ?? "",
        relationship: patient?.emergencyContactRelationship ?? null,
        contactPhone: spaced(patient?.emergencyContactPhone ?? ""),
        supervisorId: patient?.supervisorId ?? null,
        notes: patient?.intakeNotes ?? "",
    };
    const optional: Optional[] = patient
        ? ["nin", ...API_OPTIONAL.filter(name => !initialValues[name]?.trim())]
        : [];

    const formik = useFormik<PatientFormValues>({
        initialValues,
        validationSchema: schemaFor(patient !== null, optional),
        onSubmit: async (values, helpers) => {
            if (!values.birthDate || !values.gender || !values.relationship)
                return;
            const canWalk = values.canWalk === "YES";
            const input: PatientInput = {
                firstName: values.firstName.trim(),
                lastName: values.lastName.trim(),
                dateOfBirth: values.birthDate,
                gender: values.gender,
                email: values.email.trim(),
                address: values.address.trim() || undefined,
                phone: wirePhone(values.phone),
                // Left out, the API keeps the one it has.
                nin: values.nin.replace(/\s/g, "") || undefined,
                emergencyContactName: values.contactName.trim(),
                emergencyContactRelationship: values.relationship,
                emergencyContactPhone: wirePhone(values.contactPhone),
                supervisorId: values.supervisorId ?? undefined,
                intakeNotes:
                    (patient
                        ? values.notes.trim()
                        : withIntakeAnswers(values.notes, {
                              canWalk,
                              mobilityAids: values.mobilityAids,
                              medicalInfo: values.medicalInfo,
                          })) || undefined,
            };
            try {
                await onSave(input, {
                    conditions: values.conditions,
                    allergies:
                        values.hasAllergies === "YES" ? values.allergies : [],
                    medications: values.medications,
                });
            } catch (thrown) {
                const error = toApiClientError(thrown);
                const field = ERROR_FIELD[error.code];
                if (field) {
                    await helpers.setFieldTouched(field, true, false);
                    helpers.setFieldError(field, error.message);
                } else if (error.code !== "SESSION_ENDED")
                    notify.error(
                        patient ? "Patient not updated" : "Patient not added",
                        error.message,
                    );
            }
        },
    });
    const { values } = formik;
    const needed: (string | null)[] = [
        values.firstName,
        values.lastName,
        values.birthDate,
        values.gender,
        values.email,
        values.contactName,
        values.relationship,
        ...([...API_OPTIONAL, "nin"] as const)
            .filter(name => !optional.includes(name))
            .map(name => values[name]),
    ];
    // The medication list and the medical information may stay empty.
    const healthFilled =
        values.conditions.length > 0 &&
        values.canWalk !== null &&
        (values.canWalk === "YES" || values.mobilityAids.length > 0) &&
        values.hasAllergies !== null &&
        (values.hasAllergies === "NO" || values.allergies.length > 0);
    const filled =
        needed.every(value => value?.trim()) &&
        (patient !== null || healthFilled);
    return { formik, filled };
}
