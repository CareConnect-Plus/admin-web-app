"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    FamilyInput,
    FamilyRelationship,
} from "@/features/patients/types";

export type FamilyMemberValues = {
    fullName: string;
    email: string;
    relationship: FamilyRelationship | null;
};

/** Add Family Member. An email already on the patient is refused. */
export function useFamilyMemberController({
    takenEmails,
    onSave,
}: {
    takenEmails: readonly string[];
    onSave: (input: FamilyInput) => Promise<void>;
}) {
    const formik = useFormik<FamilyMemberValues>({
        initialValues: { fullName: "", email: "", relationship: null },
        validationSchema: Yup.object({
            fullName: Yup.string().trim().required("Enter the full name"),
            email: Yup.string()
                .trim()
                .required("Enter the email address")
                .email("Enter an email address like name@example.com")
                .test(
                    "taken",
                    "This person already has access or an invitation",
                    value =>
                        !value ||
                        !takenEmails.includes(value.trim().toLowerCase()),
                ),
            relationship: Yup.string()
                .nullable()
                .required("Choose the relationship"),
        }),
        onSubmit: async ({ fullName, email, relationship }) => {
            if (!relationship) return;
            await onSave({
                fullName: fullName.trim(),
                email: email.trim(),
                relationship,
            });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled };
}
