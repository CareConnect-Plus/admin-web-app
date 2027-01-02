"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    MonitoringThresholds,
    MonitoringThresholdsInput,
} from "@/features/monitoring/types";
import type { SaveResult } from "@/lib/saving";

export type ThresholdsValues = Record<keyof MonitoringThresholdsInput, string>;

/** The largest whole number the contract's int32 fields hold. */
const INT32_MAX = 2_147_483_647;

/** "300ms", "300 ms" and "300" all give 300. Null when it is not a number. */
export function parseLimit(text: string, unit: "ms" | "%" | ""): number | null {
    const trimmed = text.trim().toLowerCase();
    const figure =
        unit && trimmed.endsWith(unit)
            ? trimmed.slice(0, -unit.length).trim()
            : trimmed;
    return /^\d+(\.\d+)?$/.test(figure) ? Number(figure) : null;
}

const percent = (required: string) =>
    Yup.string()
        .trim()
        .required(required)
        .test("percent", "Enter a percentage from 0 to 100", value => {
            if (!value) return true;
            const figure = parseLimit(value, "%");
            return figure !== null && figure <= 100;
        });

const whole = (required: string, unit: "ms" | "", min: number) =>
    Yup.string()
        .trim()
        .required(required)
        .test("whole", `Enter a whole number, ${min} or more`, value => {
            if (!value) return true;
            const figure = parseLimit(value, unit);
            return figure !== null && Number.isInteger(figure) && figure >= min;
        })
        .test("max", "Enter a smaller number", value => {
            const figure = value ? parseLimit(value, unit) : null;
            return figure === null || figure <= INT32_MAX;
        });

const schema = Yup.object({
    maxResponseMs: whole("Enter the maximum API response time", "ms", 1),
    minUptimePercent: percent("Enter the minimum API success rate"),
    maxFailedJobs: whole("Enter the maximum failed jobs", "", 0),
    maxErrorRatePercent: percent("Enter the maximum 24h error rate"),
    minBleSyncPercent: percent("Enter the minimum BLE sync success rate"),
});

const toValues = (limits: MonitoringThresholds | null): ThresholdsValues => ({
    maxResponseMs: limits ? `${limits.maxResponseMs}ms` : "",
    minUptimePercent: limits ? `${limits.minUptimePercent}%` : "",
    maxFailedJobs: limits ? String(limits.maxFailedJobs) : "",
    maxErrorRatePercent: limits ? `${limits.maxErrorRatePercent}%` : "",
    minBleSyncPercent: limits ? `${limits.minBleSyncPercent}%` : "",
});

/** Configure Thresholds: all five limits are required, as in the contract. */
export function useThresholdsController({
    opened,
    onSave,
}: {
    /** The limits the form starts from, or null the first time. */
    opened: MonitoringThresholds | null;
    onSave: (input: MonitoringThresholdsInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<ThresholdsValues>({
        initialValues: toValues(opened),
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: async (values, { setStatus }) => {
            setStatus(undefined);
            const result = await onSave({
                // The schema has already refused anything that is not a number.
                maxResponseMs: parseLimit(values.maxResponseMs, "ms")!,
                minUptimePercent: parseLimit(values.minUptimePercent, "%")!,
                maxFailedJobs: parseLimit(values.maxFailedJobs, "")!,
                maxErrorRatePercent: parseLimit(
                    values.maxErrorRatePercent,
                    "%",
                )!,
                minBleSyncPercent: parseLimit(values.minBleSyncPercent, "%")!,
            });
            if (typeof result === "object") setStatus(result.refused);
        },
    });

    return {
        formik,
        /** Why the server refused the limits. It does not say which one. */
        refused: formik.status as string | undefined,
    };
}
