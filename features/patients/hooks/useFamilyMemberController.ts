"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type FamilyMemberValues = {
    name: string;
    email: string;
    relationship: string | null;
};
export type FamilyMemberInput = {
    name: string;
    email: string;
    relationship: string;
};

/** Add Family Member. An email already on the patient is refused. */
export function useFamilyMemberController({
    takenEmails,
    onSave,
}: {
    takenEmails: readonly string[];
    onSave: (input: FamilyMemberInput) => Promise<void>;
}) {
    const formik = useFormik<FamilyMemberValues>({
        initialValues: { name: "", email: "", relationship: null },
        validationSchema: Yup.object({
            name: Yup.string().trim().required("Enter the full name"),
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
        onSubmit: async ({ name, email, relationship }) => {
            if (!relationship) return;
            await onSave({
                name: name.trim(),
                email: email.trim(),
                relationship,
            });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled };
}
