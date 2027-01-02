"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    hasUnknownMergeField,
    MERGE_FIELDS,
} from "@/features/notification-templates/mergeFields";
import type {
    NotificationTemplate,
    TemplateInput,
    TemplateType,
} from "@/features/notification-templates/types";
import { notify } from "@/lib/notify";
import type { SaveResult } from "@/lib/saving";

export const NAME_MAX = 100; // ASSUMED: the contract gives no limit
export const SUBJECT_MAX = 150; // ASSUMED: the contract gives no limit
export const TEMPLATE_BODY_MAX = 5000; // ASSUMED: the contract gives no limit

export type TemplateValues = {
    type: TemplateType | null;
    name: string;
    subject: string;
    body: string;
};

/** Text that may hold only the merge fields the backend knows. */
const emailText = (message: string) =>
    Yup.string()
        .trim()
        .required(message)
        .test(
            "merge-fields",
            `Use only ${MERGE_FIELDS.map(field => field.token).join(" and ")}`,
            value => !hasUnknownMergeField(value ?? ""),
        );

const schema = Yup.object({
    type: Yup.string().nullable().required("Choose the notification type"),
    name: Yup.string().trim().required("Enter a template name"),
    subject: emailText("Enter a subject line"),
    body: emailText("Write the email"),
});

/**
 * Create Notification Template, or Edit when `template` is given. `type` is
 * chosen already on a new one. What was
 * typed stays, whatever `onSave` answers; the page leaves once it is saved.
 */
export function useTemplateController({
    template,
    type = null,
    onSave,
}: {
    template: NotificationTemplate | null;
    type?: TemplateType | null;
    onSave: (input: TemplateInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<TemplateValues>({
        initialValues: {
            type: template?.type ?? type,
            name: template?.name ?? "",
            subject: template?.subject ?? "",
            body: template?.body ?? "",
        },
        validationSchema: schema,
        onSubmit: async ({ type, name, subject, body }) => {
            if (!type) return;
            const result = await onSave({
                type,
                name: name.trim(),
                subject: subject.trim(),
                body: body.trim(),
            });
            if (typeof result === "object") notify.error(result.refused);
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
