"use client";

import * as React from "react";

import { TextField } from "@/components/form/text-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { useSaveThresholds } from "@/features/monitoring/hooks/useSaveThresholds";
import {
    useThresholdsController,
    type ThresholdsValues,
} from "@/features/monitoring/hooks/useThresholdsController";
import type { MonitoringThresholds } from "@/features/monitoring/types";
import {
    DialogForm,
    FormDialog,
    NO_CHANGES,
} from "@/features/patients/components/FormDialog";

const FIELDS: {
    name: keyof ThresholdsValues;
    label: string;
    placeholder: string;
    inputMode: "numeric" | "decimal";
    hint?: string;
}[] = [
    {
        name: "maxResponseMs",
        label: "Max API Response Time (ms)",
        placeholder: "e.g 300ms",
        inputMode: "numeric",
    },
    {
        name: "minUptimePercent",
        label: "Min API Success Rate (%)",
        placeholder: "e.g 99.9%",
        inputMode: "decimal",
    },
    {
        name: "maxFailedJobs",
        label: "Max Failed Jobs",
        placeholder: "e.g 10",
        inputMode: "numeric",
        hint: "Saved, but job queues are not shown on this page yet.",
    },
    {
        name: "maxErrorRatePercent",
        label: "Max 24h Error Rate (%)",
        placeholder: "e.g 1.5%",
        inputMode: "decimal",
    },
    {
        name: "minBleSyncPercent",
        label: "Min BLE Sync Success Rate (%)",
        placeholder: "e.g 94%",
        inputMode: "decimal",
    },
];

/**
 * Configure Thresholds, Figma nodes 4604:120824 (empty) and 4604:120846
 * (filled). It stays open whatever the page behind it does (spec 0024 AC-14).
 */
export function ThresholdsDialog({
    open,
    onOpenChange,
    thresholds,
    returnFocusTo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The saved limits, or null the first time. Read only as it opens. */
    thresholds: MonitoringThresholds | null;
    /** Takes focus on close: saving can remove the button that opened this. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Configure Thresholds"
            description="Set the limits that platform health is judged by."
            returnFocusTo={returnFocusTo}
        >
            <ThresholdsForm
                thresholds={thresholds}
                onDone={() => onOpenChange(false)}
            />
        </FormDialog>
    );
}

function ThresholdsForm({
    thresholds,
    onDone,
}: {
    thresholds: MonitoringThresholds | null;
    onDone: () => void;
}) {
    const { opened, save, clashDialog } = useSaveThresholds(thresholds);
    const { formik, refused } = useThresholdsController({
        opened,
        onSave: async input => {
            const result = await save(input);
            if (result === "saved") onDone();
            return result;
        },
    });

    return (
        <>
            <DialogForm
                formik={formik}
                submitLabel="Configure Threshold"
                blocked={
                    formik.dirty
                        ? null
                        : opened
                          ? NO_CHANGES
                          : "Enter all five limits"
                }
            >
                {FIELDS.map(({ name, ...field }) => (
                    <TextField
                        key={name}
                        {...field}
                        autoComplete="off"
                        maxLength={16}
                        className="gap-1 [&_input]:h-12 [&_input]:px-3 [&_label]:leading-4.5"
                        field={formik.getFieldProps(name)}
                        meta={formik.getFieldMeta(name)}
                    />
                ))}
                {refused && (
                    <p role="alert" className="text-danger text-sm">
                        {refused}
                    </p>
                )}
            </DialogForm>
            <ClashDialog {...clashDialog} />
        </>
    );
}
