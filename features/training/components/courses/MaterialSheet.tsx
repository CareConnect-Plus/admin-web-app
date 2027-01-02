"use client";

import * as React from "react";

import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import {
    INPUT_CLASS,
    TEXTAREA_CLASS,
} from "@/features/training/components/TrainingBits";
import {
    MATERIAL_TITLE_MAX,
    useMaterialController,
} from "@/features/training/hooks/useMaterialController";
import type { MaterialRow } from "@/features/training/lib/courses";
import { MATERIAL_TYPES } from "@/features/training/trainingLabels";

const TYPE_OPTIONS = Object.entries(MATERIAL_TYPES).map(([value, label]) => ({
    value,
    label,
}));

/**
 * Adds or edits one material (spec 0030 AC-3). Not drawn in the Figma. Render it
 * outside the course form, or its submit would reach that form too.
 */
export function MaterialSheet({
    editing,
    onClose,
    onSave,
    returnFocusTo,
}: {
    /** The material to edit, "new" for a new one, or null while closed. */
    editing: MaterialRow | "new" | null;
    onClose: () => void;
    onSave: (material: MaterialRow) => void;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const formId = React.useId();
    const adding = editing === "new";
    const button = "h-11 flex-1 font-semibold";
    return (
        <SideSheet
            open={editing !== null}
            onOpenChange={open => !open && onClose()}
            title={adding || !editing ? "Add material" : "Edit material"}
            description="A video opens from its link. A reading is shown as plain text."
            divided
            className="w-[639px]"
            titleClassName="text-xl leading-[normal]"
            footerClassName="flex-nowrap border-t-0 pt-8 pb-6"
            returnFocusTo={returnFocusTo}
            footer={
                <>
                    <Button
                        variant="secondary"
                        className={button}
                        onClick={onClose}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" form={formId} className={button}>
                        {adding || !editing ? "Add Material" : "Save Material"}
                    </Button>
                </>
            }
        >
            {editing && (
                <MaterialForm
                    formId={formId}
                    material={adding ? null : (editing as MaterialRow)}
                    onSave={onSave}
                />
            )}
        </SideSheet>
    );
}

function MaterialForm({
    formId,
    material,
    onSave,
}: {
    formId: string;
    material: MaterialRow | null;
    onSave: (material: MaterialRow) => void;
}) {
    const formik = useMaterialController({ material, onSave });
    return (
        <Form formik={formik} id={formId} className="gap-6">
            <TextField
                label="Title"
                placeholder="Enter a title"
                autoComplete="off"
                maxLength={Math.max(
                    MATERIAL_TITLE_MAX,
                    formik.initialValues.title.length,
                )}
                className={INPUT_CLASS}
                field={formik.getFieldProps("title")}
                meta={formik.getFieldMeta("title")}
            />
            <RadioCardField
                label="Kind"
                columns={2}
                bordered
                options={TYPE_OPTIONS}
                field={formik.getFieldProps("type")}
                meta={formik.getFieldMeta("type")}
                helpers={formik.getFieldHelpers("type")}
            />
            {formik.values.type === "VIDEO" ? (
                <TextField
                    label="Video link"
                    placeholder="https://"
                    type="url"
                    autoComplete="off"
                    className={INPUT_CLASS}
                    field={formik.getFieldProps("videoUrl")}
                    meta={formik.getFieldMeta("videoUrl")}
                />
            ) : (
                <TextareaField
                    label="Reading text"
                    placeholder="Type or paste the text carers should read"
                    rows={10}
                    className={`${TEXTAREA_CLASS} **:data-[slot=textarea]:py-3`}
                    field={formik.getFieldProps("body")}
                    meta={formik.getFieldMeta("body")}
                />
            )}
            <TextField
                label="Minutes (optional)"
                placeholder="How long it takes"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                className={INPUT_CLASS}
                field={formik.getFieldProps("minutes")}
                meta={formik.getFieldMeta("minutes")}
            />
        </Form>
    );
}
