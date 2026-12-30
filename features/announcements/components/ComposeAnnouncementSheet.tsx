"use client";

import * as React from "react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import {
    BODY_MAX,
    SEND_TIMES,
    TITLE_MAX,
    useAnnouncementController,
} from "@/features/announcements/hooks/useAnnouncementController";
import {
    AUDIENCE_LABELS,
    DELIVERY_LABELS,
    optionsOf,
} from "@/features/announcements/labels";
import {
    PLAN_OPTIONS_STUB,
    saveAnnouncementStub,
    TENANT_OPTIONS_STUB,
} from "@/features/announcements/stubs/announcements";
import type {
    Announcement,
    AnnouncementInput,
} from "@/features/announcements/types";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { formatDateTime, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

const TIMINGS = [
    { value: "NOW", label: "Send Immediately" },
    { value: "LATER", label: "Schedule for Later" },
];
const DELIVERIES = optionsOf(DELIVERY_LABELS);
const AUDIENCES = optionsOf(AUDIENCE_LABELS);

/** This Figma frame draws 48px controls with a 6px radius, 4px under the label. */
const FIELD = "gap-1 [&>label]:leading-4.5";
const INPUT_CLASS = `${FIELD} **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3`;
const SELECT_CLASS = `${FIELD} **:data-[slot=select-trigger]:h-12 **:data-[slot=select-trigger]:rounded-sm **:data-[slot=select-trigger]:px-3`;
const DATE_CLASS = `${FIELD} **:data-[slot=popover-trigger]:h-12 **:data-[slot=popover-trigger]:rounded-sm **:data-[slot=popover-trigger]:px-3`;

/** 50px cards, 16px apart, with an 18px radio, as in the Figma. */
const AUDIENCE_CLASS = cn(
    "gap-2 [&>label]:leading-4.5",
    "**:[[role=radiogroup]]:gap-4 [&_[role=radiogroup]_label]:items-center [&_[role=radiogroup]_label]:gap-2 [&_[role=radiogroup]_label]:p-3.75",
    "**:data-[slot=radio]:mt-0 **:data-[slot=radio]:size-4.5 [&_[role=radiogroup]_label_span]:leading-4.5",
);

const savedMessage = ({ action, scheduledFor }: AnnouncementInput) => {
    if (action === "SEND") {
        return ["Announcement sent", "It is on its way to the chosen tenants."];
    }
    if (action === "SCHEDULE" && scheduledFor) {
        return [
            "Announcement scheduled",
            `It will be sent on ${formatDateTime(scheduledFor)}.`,
        ];
    }
    return ["Draft saved", "It will not be sent until you choose to send it."];
};

/**
 * Compose Announcement, or Edit when `announcement` is given (spec 0026, Figma
 * nodes 4604:122200, 4604:122237 and 4604:122274). Closes itself once saved.
 */
export function ComposeAnnouncementSheet({
    open,
    onOpenChange,
    announcement = null,
    returnFocusTo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    announcement?: Announcement | null;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const formId = React.useId();
    const user = useAppSelector(selectUser);
    const { formik, saveDraft, savingDraft, isLoading } =
        useAnnouncementController({
            announcement,
            onSave: async input => {
                await saveAnnouncementStub(announcement?.id ?? null, input, {
                    name: user?.fullName ?? null,
                    role: user?.role.name ?? null,
                }); // STUB: becomes the create or edit announcement mutation
                const [title, text] = savedMessage(input);
                notify.success(title, text);
                onOpenChange(false);
            },
        });
    const { timing, audience } = formik.values;

    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };

    const draft = async () => {
        if (await saveDraft()) return;
        const form = document.getElementById(formId);
        form?.querySelector<HTMLElement>('[name="title"]')?.focus();
    };

    const submit = (
        <SubmitButton
            formik={formik}
            form={formId}
            disabled={savingDraft}
            size="lg"
            className="font-semibold"
        >
            {timing === "LATER" ? "Schedule Announcement" : "Send Now"}
        </SubmitButton>
    );

    return (
        <SideSheet
            open={open}
            onOpenChange={change}
            returnFocusTo={returnFocusTo}
            title={announcement ? "Edit Announcement" : "Compose Announcement"}
            titleClassName="leading-[normal] font-bold"
            description={
                <span className="-mt-0.5 mb-1 block text-base leading-[normal]">
                    All broadcasts and target lists are permanently logged.
                </span>
            }
            footerClassName="grid grid-cols-2 border-t-0 pt-5.75 pb-6"
            footer={
                <>
                    <Button
                        variant="secondary"
                        size="lg"
                        className="font-semibold"
                        loading={savingDraft}
                        disabled={formik.isSubmitting}
                        onClick={() => void draft()}
                    >
                        Save as Draft
                    </Button>
                    {formik.dirty ? (
                        submit
                    ) : (
                        <DisabledReason
                            reason={
                                announcement
                                    ? "No changes yet"
                                    : "Write the announcement first"
                            }
                        >
                            {submit}
                        </DisabledReason>
                    )}
                </>
            }
        >
            <Form id={formId} formik={formik} className="gap-5">
                <TextField
                    label="Announcement Title"
                    placeholder="Write announcement title"
                    autoComplete="off"
                    maxLength={TITLE_MAX}
                    className={cn(INPUT_CLASS, "mb-1")}
                    field={formik.getFieldProps("title")}
                    meta={formik.getFieldMeta("title")}
                />
                <TextareaField
                    label="Body Content"
                    placeholder="Write a clear message for tenant admins and platform users...."
                    maxLength={BODY_MAX}
                    className={cn(
                        FIELD,
                        "**:data-[slot=textarea]:field-sizing-content **:data-[slot=textarea]:max-h-120 **:data-[slot=textarea]:min-h-41 **:data-[slot=textarea]:rounded-sm **:data-[slot=textarea]:px-3 **:data-[slot=textarea]:py-3.75",
                    )}
                    field={formik.getFieldProps("body")}
                    meta={formik.getFieldMeta("body")}
                />
                <div className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                    <SelectField
                        label="Send Timing"
                        placeholder="Select send timing"
                        options={TIMINGS}
                        className={SELECT_CLASS}
                        field={formik.getFieldProps("timing")}
                        meta={formik.getFieldMeta("timing")}
                        helpers={formik.getFieldHelpers("timing")}
                    />
                    <SelectField
                        label="Delivery Method"
                        placeholder="Select delivery method"
                        options={DELIVERIES}
                        className={SELECT_CLASS}
                        field={formik.getFieldProps("delivery")}
                        meta={formik.getFieldMeta("delivery")}
                        helpers={formik.getFieldHelpers("delivery")}
                    />
                    {timing === "LATER" && (
                        <>
                            <DateField
                                label="Send Date"
                                placeholder="Select send date"
                                minDate={toIsoDate(new Date())}
                                className={DATE_CLASS}
                                field={formik.getFieldProps("date")}
                                meta={formik.getFieldMeta("date")}
                                helpers={formik.getFieldHelpers("date")}
                            />
                            <SelectField
                                label="Send Time (WAT)"
                                placeholder="Select send time"
                                options={SEND_TIMES}
                                className={SELECT_CLASS}
                                field={formik.getFieldProps("time")}
                                meta={formik.getFieldMeta("time")}
                                helpers={formik.getFieldHelpers("time")}
                            />
                        </>
                    )}
                </div>
                <RadioCardField
                    label="Target Audience"
                    options={AUDIENCES}
                    columns={3}
                    bordered
                    className={AUDIENCE_CLASS}
                    field={formik.getFieldProps("audience")}
                    meta={formik.getFieldMeta("audience")}
                    helpers={formik.getFieldHelpers("audience")}
                />
                {audience === "PLANS" && (
                    <SelectField
                        multiple
                        label="Plans"
                        placeholder="Select plans"
                        options={PLAN_OPTIONS_STUB} // STUB: becomes the plan list query
                        className={SELECT_CLASS}
                        field={formik.getFieldProps("planCodes")}
                        meta={formik.getFieldMeta("planCodes")}
                        helpers={formik.getFieldHelpers("planCodes")}
                    />
                )}
                {audience === "TENANTS" && (
                    <SelectField
                        multiple
                        label="Tenants"
                        placeholder="Select tenants"
                        options={TENANT_OPTIONS_STUB} // STUB: becomes the tenant list query
                        className={SELECT_CLASS}
                        field={formik.getFieldProps("tenantIds")}
                        meta={formik.getFieldMeta("tenantIds")}
                        helpers={formik.getFieldHelpers("tenantIds")}
                    />
                )}
            </Form>
        </SideSheet>
    );
}
