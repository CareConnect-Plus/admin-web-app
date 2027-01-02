"use client";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { useClinicalNoteController } from "@/features/clinical/hooks/useClinicalNoteController";
import type { SaveResult } from "@/features/clinical/lib/saving";
import { CLINICAL_NOTE_MAX } from "@/features/clinical/rules";

/** One required clinical note and the button that saves it. */
export function NoteForm({
    label,
    placeholder,
    hint,
    min,
    requiredMessage,
    submitLabel,
    onSave,
}: {
    label: string;
    placeholder: string;
    /** Said before anyone types, such as that the carer will read it. */
    hint?: string;
    min: number;
    requiredMessage: string;
    submitLabel: string;
    onSave: (note: string) => Promise<SaveResult>;
}) {
    const { formik, isLoading } = useClinicalNoteController({
        min,
        requiredMessage,
        onSave,
    });
    return (
        <Form formik={formik} className="flex flex-col gap-5">
            <TextareaField
                label={label}
                placeholder={placeholder}
                hint={hint}
                required
                maxLength={CLINICAL_NOTE_MAX}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
            <div className="flex justify-end">
                <SubmitButton formik={formik} loading={isLoading} size="lg">
                    {submitLabel}
                </SubmitButton>
            </div>
        </Form>
    );
}
