"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { findPerson, SUPERVISORS } from "@/features/patients/stubs/people";
import type { Gender, Patient, PatientInput } from "@/features/patients/types";
import { localPhone } from "@/features/tenants/hooks/useTenantFormController";
import { toIsoDate } from "@/lib/format";

export const NAME_MAX = 60; // ASSUMED: no contract yet
export const EMAIL_MAX = 254;
export const ADDRESS_MAX = 200; // ASSUMED:
export const NOTES_MAX = 2000; // ASSUMED:

export type PatientFormValues = {
    firstName: string;
    lastName: string;
    birthDate: string | null;
    gender: Gender | null;
    email: string;
    address: string;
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
    email: Yup.string()
        .trim()
        .required("Enter the email address")
        .email("Enter an email address like name@example.com"),
    address: Yup.string().trim().required("Enter the home address"),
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
    onSave: (input: PatientInput) => Promise<void>;
}) {
    const formik = useFormik<PatientFormValues>({
        initialValues: {
            firstName: patient?.firstName ?? "",
            lastName: patient?.lastName ?? "",
            birthDate: patient?.birthDate ?? null,
            gender: patient?.gender ?? null,
            email: patient?.email ?? "",
            address: patient?.address ?? "",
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
                !values.relationship
            )
                return;
            await onSave({
                firstName: values.firstName.trim(),
                lastName: values.lastName.trim(),
                birthDate: values.birthDate,
                gender: values.gender,
                email: values.email.trim(),
                address: values.address.trim(),
                phone: `+234${localPhone(values.phone)}`,
                nin: values.nin.replace(/\s/g, ""),
                contact: {
                    name: values.contactName.trim(),
                    relationship: values.relationship,
                    phone: `+234${localPhone(values.contactPhone)}`,
                },
                supervisor,
                intakeNotes: values.notes.trim(),
            });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled, isLoading: formik.isSubmitting };
}
