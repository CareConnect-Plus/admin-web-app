"use client";

import { useFormik, type FormikProps } from "formik";
import * as Yup from "yup";

import { findPerson, SUPERVISORS } from "@/features/patients/stubs/people";
import { intakeOf } from "@/features/patients/intakeHealth";
import type {
    Gender,
    IntakeAllergy,
    IntakeHealth,
    IntakeMedication,
    Patient,
    PatientInput,
} from "@/features/patients/types";
import {
    uploadProblem,
    type Upload,
} from "@/features/training/hooks/useCourseFormController";
import { localPhone } from "@/features/tenants/hooks/useTenantFormController";
import { toIsoDate } from "@/lib/format";

export const NAME_MAX = 60; // ASSUMED: no contract yet
export const EMAIL_MAX = 254;
export const ADDRESS_MAX = 200; // ASSUMED:
export const NOTES_MAX = 2000; // ASSUMED:

type YesNo = "YES" | "NO";
export type PatientFormik = FormikProps<PatientFormValues>;
export type PatientFormValues = {
    firstName: string;
    lastName: string;
    birthDate: string | null;
    gender: Gender | null;
    /** Names from the conditions list, or ones already on the record. */
    conditions: string[];
    canWalk: YesNo | null;
    mobilityAids: string[];
    hasAllergies: YesNo | null;
    allergies: IntakeAllergy[];
    medications: IntakeMedication[];
    medicalInfo: string;
    email: string;
    address: string;
    proofOfAddress: Upload | null;
    /** The part after +234. */
    phone: string;
    nin: string;
    contactName: string;
    relationship: string | null;
    contactPhone: string;
    /** The supervisor's name, until the staff list gives an id. */
    supervisor: string | null;
    notes: string;
};

const phone = (label: string) =>
    Yup.string()
        .required(label)
        .test(
            "digits",
            "Enter 10 digits",
            value => !value || localPhone(value).length === 10,
        );

const schema = Yup.object({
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
    email: Yup.string()
        .trim()
        .required("Enter the email address")
        .email("Enter an email address like name@example.com"),
    address: Yup.string().trim().required("Enter the home address"),
    proofOfAddress: Yup.mixed<Upload>()
        .nullable()
        .test("upload", (value, context) => {
            const problem = uploadProblem(value, "Upload a utility bill");
            return !problem || context.createError({ message: problem });
        }),
    phone: phone("Enter the phone number"),
    nin: Yup.string()
        .required("Enter the NIN")
        .test(
            "digits",
            "NIN must contain exactly 11 digits.",
            value => !value || /^\d{11}$/.test(value.replace(/\s/g, "")),
        ),
    contactName: Yup.string().trim().required("Enter the contact's full name"),
    relationship: Yup.string().nullable().required("Choose the relationship"),
    contactPhone: phone("Enter the contact's phone number"),
    supervisor: Yup.string().nullable().required("Choose a supervisor"),
    notes: Yup.string().trim().required("Enter the initial assessment notes"),
});

const spaced = (value: string) =>
    localPhone(value).replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");

/**
 * Add New Patient, or Edit Patient when `patient` is given. `onSave` runs the
 * (stubbed) request with trimmed values.
 */
export function usePatientFormController({
    patient,
    onSave,
}: {
    patient: Patient | null;
    onSave: (input: PatientInput, health: IntakeHealth) => Promise<void>;
}) {
    const health = patient ? intakeOf(patient.health) : null;
    const proof = patient?.proofOfAddress;
    const formik = useFormik<PatientFormValues>({
        initialValues: {
            firstName: patient?.firstName ?? "",
            lastName: patient?.lastName ?? "",
            birthDate: patient?.birthDate ?? null,
            gender: patient?.gender ?? null,
            conditions: health?.conditions ?? [],
            canWalk: patient && (patient.canWalk ? "YES" : "NO"),
            mobilityAids: patient?.mobilityAids ?? [],
            hasAllergies:
                health && (health.allergies.length > 0 ? "YES" : "NO"),
            allergies: health?.allergies ?? [],
            medications: health?.medications ?? [],
            medicalInfo: patient?.medicalInfo ?? "",
            email: patient?.email ?? "",
            address: patient?.address ?? "",
            proofOfAddress: proof
                ? { ...proof, minutes: null, status: "done", progress: 100 }
                : null,
            phone: spaced(patient?.phone ?? ""),
            nin: patient?.nin ?? "",
            contactName: patient?.contact.name ?? "",
            relationship: patient?.contact.relationship ?? null,
            contactPhone: spaced(patient?.contact.phone ?? ""),
            supervisor: patient?.supervisor.name ?? null,
            notes: patient?.intakeNotes ?? "",
        },
        validationSchema: schema,
        onSubmit: async values => {
            const supervisor = findPerson(SUPERVISORS, values.supervisor);
            if (
                !supervisor ||
                !values.birthDate ||
                !values.gender ||
                !values.proofOfAddress ||
                !values.relationship
            )
                return;
            const canWalk = values.canWalk === "YES";
            const { name, sizeBytes } = values.proofOfAddress;
            const input: PatientInput = {
                firstName: values.firstName.trim(),
                lastName: values.lastName.trim(),
                birthDate: values.birthDate,
                gender: values.gender,
                email: values.email.trim(),
                address: values.address.trim(),
                proofOfAddress: { name, sizeBytes }, // STUB: becomes the uploaded file's id
                phone: `+234${localPhone(values.phone)}`,
                nin: values.nin.replace(/\s/g, ""),
                contact: {
                    name: values.contactName.trim(),
                    relationship: values.relationship,
                    phone: `+234${localPhone(values.contactPhone)}`,
                },
                supervisor,
                intakeNotes: values.notes.trim(),
                canWalk,
                mobilityAids: canWalk ? [] : values.mobilityAids,
                medicalInfo: values.medicalInfo.trim(),
            };
            await onSave(input, {
                conditions: values.conditions,
                allergies:
                    values.hasAllergies === "YES" ? values.allergies : [],
                medications: values.medications,
            });
        },
    });
    const { values } = formik;
    // The medication list and the medical information may stay empty.
    const filled =
        [
            values.firstName,
            values.lastName,
            values.birthDate,
            values.gender,
            values.canWalk,
            values.hasAllergies,
            values.email,
            values.address,
            values.phone,
            values.nin,
            values.contactName,
            values.relationship,
            values.contactPhone,
            values.supervisor,
            values.notes,
        ].every(value => value?.trim()) &&
        values.conditions.length > 0 &&
        (values.canWalk === "YES" || values.mobilityAids.length > 0) &&
        (values.hasAllergies === "NO" || values.allergies.length > 0) &&
        values.proofOfAddress !== null;
    return { formik, filled };
}
