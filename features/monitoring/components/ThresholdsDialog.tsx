"use client";

import * as React from "react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    useThresholdsController,
    type ThresholdsValues,
} from "@/features/monitoring/hooks/useThresholdsController";
import type {
    MonitoringThresholds,
    MonitoringThresholdsInput,
} from "@/features/monitoring/types";

const FIELDS: {
    name: keyof ThresholdsValues;
    label: string;
    placeholder: string;
    inputMode: "numeric" | "decimal";
}[] = [
    {
        name: "maxResponseMs",
        label: "Max API Response Time (ms)",
        placeholder: "e.g 300ms",
        inputMode: "numeric",
    },
    {
        name: "minUptimePercent",
        label: "Min API Uptime (%)",
        placeholder: "e.g 99.9%",
        inputMode: "decimal",
    },
    {
        name: "maxFailedJobs",
        label: "Max Failed Jobs",
        placeholder: "e.g 10",
        inputMode: "numeric",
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
 * (filled). Closes once `onSave` resolves.
 */
export function ThresholdsDialog({
    open,
    onOpenChange,
    thresholds,
    onSave,
    returnFocusTo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The saved limits, or null the first time. */
    thresholds: MonitoringThresholds | null;
    onSave: (input: MonitoringThresholdsInput) => Promise<void>;
    /** Takes focus on close: saving can remove the button that opened this. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const { formik, isLoading } = useThresholdsController({
        thresholds,
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
        },
    });

    const close = () => {
        onOpenChange(false);
        formik.resetForm();
    };

    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            className="font-semibold"
        >
            Configure Threshold
        </SubmitButton>
    );

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                if (next) onOpenChange(true);
                else close();
            }}
        >
            <DialogContent finalFocus={returnFocusTo} className="gap-6">
                <DialogHeader className="gap-0.5 pr-0">
                    <DialogTitle className="pr-10 leading-[normal] font-bold">
                        Configure Thresholds
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        Set performance limits for platform services and receive
                        alerts when monitoring metrics exceed the configured
                        thresholds.
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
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
                    <DialogFooter className="grid grid-cols-2 pt-9 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            className="font-semibold"
                            disabled={isLoading}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        {formik.dirty ? (
                            submit
                        ) : (
                            <DisabledReason
                                reason={
                                    thresholds
                                        ? "No changes yet"
                                        : "Enter all five limits"
                                }
                            >
                                {submit}
                            </DisabledReason>
                        )}
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
