"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    Announcement,
    AnnouncementInput,
    Audience,
    Delivery,
} from "@/features/announcements/types";
import { formatTime, toIsoDate } from "@/lib/format";

export const TITLE_MAX = 150; // ASSUMED: the contract gives no limit
export const BODY_MAX = 5000; // ASSUMED: the contract gives no limit

export type SendTiming = "NOW" | "LATER";

export type AnnouncementValues = {
    title: string;
    body: string;
    timing: SendTiming | null;
    /** The send day and time, in Lagos. Only for LATER. */
    date: string | null;
    time: string | null;
    delivery: Delivery | null;
    audience: Audience | null;
    planCodes: string[];
    tenantIds: string[];
};

/** Every half hour of a day: 00:00, 00:30 and so on. */
export const SEND_TIMES = Array.from({ length: 48 }, (_, slot) => {
    const hour = String(Math.floor(slot / 2)).padStart(2, "0");
    const time = `${hour}:${slot % 2 ? "30" : "00"}`;
    return { value: time, label: time };
});

/** Lagos is one hour ahead of UTC all year. */
const toIsoDateTime = (date: string, time: string) =>
    new Date(`${date}T${time}:00+01:00`).toISOString();

const schema = Yup.object({
    title: Yup.string().trim().required("Enter the announcement title"),
    body: Yup.string().trim().required("Enter the message"),
    timing: Yup.string().nullable().required("Choose when to send it"),
    date: Yup.string()
        .nullable()
        .when("timing", {
            is: "LATER",
            then: field =>
                field
                    .required("Choose the send date")
                    .test(
                        "today",
                        "Choose today or a later date",
                        date => !date || date >= toIsoDate(new Date()),
                    ),
        }),
    time: Yup.string()
        .nullable()
        .when("timing", {
            is: "LATER",
            then: field =>
                field
                    .required("Choose the send time")
                    .test(
                        "future",
                        "Choose a time later today",
                        function (time) {
                            const { date } = this.parent as AnnouncementValues;
                            // An earlier day has its own message.
                            if (!time || date !== toIsoDate(new Date()))
                                return true;
                            return (
                                toIsoDateTime(date, time) >
                                new Date().toISOString()
                            );
                        },
                    ),
        }),
    delivery: Yup.string().nullable().required("Choose the delivery method"),
    audience: Yup.string().nullable().required("Choose who receives it"),
    planCodes: Yup.array().when("audience", {
        is: "PLANS",
        then: field => field.min(1, "Choose at least one plan"),
    }),
    tenantIds: Yup.array().when("audience", {
        is: "TENANTS",
        then: field => field.min(1, "Choose at least one tenant"),
    }),
});

function initialValues(announcement: Announcement | null): AnnouncementValues {
    const scheduledFor = announcement?.scheduledFor ?? null;
    const { audience = null, audienceIds = [] } = announcement ?? {};
    return {
        title: announcement?.title ?? "",
        body: announcement?.body ?? "",
        timing: scheduledFor ? "LATER" : null,
        date: scheduledFor && toIsoDate(scheduledFor),
        time: scheduledFor && formatTime(scheduledFor),
        delivery: announcement?.delivery ?? null,
        audience,
        planCodes: audience === "PLANS" ? audienceIds : [],
        tenantIds: audience === "TENANTS" ? audienceIds : [],
    };
}

function toInput(
    values: AnnouncementValues,
    action: AnnouncementInput["action"],
): AnnouncementInput {
    return {
        title: values.title.trim(),
        body: values.body.trim(),
        delivery: values.delivery,
        audience: values.audience,
        audienceIds:
            values.audience === "PLANS"
                ? values.planCodes
                : values.audience === "TENANTS"
                  ? values.tenantIds
                  : [],
        action,
        ...(action === "SCHEDULE" &&
            values.date &&
            values.time && {
                scheduledFor: toIsoDateTime(values.date, values.time),
            }),
    };
}

/**
 * Compose Announcement, or Edit when `announcement` is given. Submitting sends
 * or schedules it and needs every field; `saveDraft` needs only the title.
 * `onSave` runs the (stubbed) request; reject to keep the sheet open.
 */
export function useAnnouncementController({
    announcement,
    onSave,
}: {
    announcement: Announcement | null;
    onSave: (input: AnnouncementInput) => Promise<void>;
}) {
    const [savingDraft, setSavingDraft] = React.useState(false);

    const formik = useFormik<AnnouncementValues>({
        initialValues: initialValues(announcement),
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            await onSave(
                toInput(
                    values,
                    values.timing === "LATER" ? "SCHEDULE" : "SEND",
                ),
            );
            helpers.resetForm();
        },
    });

    /** False when there is no title yet, which then shows its error. */
    const saveDraft = async () => {
        if (!formik.values.title.trim()) {
            await formik.setFieldTouched("title");
            return false;
        }
        setSavingDraft(true);
        const saved = await onSave(toInput(formik.values, "DRAFT")).then(
            () => true,
            () => false, // The caller has already shown the error.
        );
        setSavingDraft(false);
        if (saved) formik.resetForm();
        return true;
    };

    return {
        formik,
        saveDraft,
        savingDraft,
        isLoading: formik.isSubmitting || savingDraft,
    };
}
