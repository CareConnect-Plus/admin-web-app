"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    EXPORT_FORMATS,
    type ConsentWithdrawalAction,
    type ExportFormat,
    type RegulatorySettings,
    type RetentionKey,
} from "@/features/settings/stubs/regulatorySettings";

// ASSUMED: the backend has not confirmed these limits (spec 0018).
const RETENTION_YEARS = { min: 1, max: 100 };
const COOLING_OFF_DAYS = { min: 1, max: 365 };
const DEFAULT_COOLING_OFF_DAYS = 30;

export type RegulatorySettingsValues = Record<RetentionKey, string> & {
    residencyConfirmed: boolean;
    withdrawalAction: string | null;
    coolingOffDays: string;
    exportFormats: string[];
};

/** What a save sends. The server records who confirmed residency, and when. */
export type RegulatorySettingsInput = Omit<RegulatorySettings, "residency"> & {
    residencyConfirmed: boolean;
};

function toValues(settings: RegulatorySettings): RegulatorySettingsValues {
    const { retention } = settings;
    return {
        residencyConfirmed: settings.residency !== null,
        patientData: String(retention.patientData),
        visitRecords: String(retention.visitRecords),
        auditLogs: String(retention.auditLogs),
        financialRecords: String(retention.financialRecords),
        withdrawalAction: settings.withdrawalAction,
        coolingOffDays: String(
            settings.coolingOffDays ?? DEFAULT_COOLING_OFF_DAYS,
        ),
        exportFormats: settings.exportFormats,
    };
}

function toInput(values: RegulatorySettingsValues): RegulatorySettingsInput {
    const action = values.withdrawalAction as ConsentWithdrawalAction;
    return {
        residencyConfirmed: values.residencyConfirmed,
        retention: {
            patientData: Number(values.patientData),
            visitRecords: Number(values.visitRecords),
            auditLogs: Number(values.auditLogs),
            financialRecords: Number(values.financialRecords),
        },
        withdrawalAction: action,
        coolingOffDays:
            action === "SCHEDULED_DELETION"
                ? Number(values.coolingOffDays)
                : null,
        exportFormats: EXPORT_FORMATS.filter((format: ExportFormat) =>
            values.exportFormats.includes(format),
        ),
    };
}

function wholeNumber(
    unit: string,
    { min, max }: { min: number; max: number },
    required: string,
) {
    return Yup.string()
        .trim()
        .required(required)
        .test(
            "range",
            `Enter a whole number of ${unit} from ${min} to ${max}`,
            value => {
                if (!value) return true;
                if (!/^\d+$/.test(value)) return false;
                return Number(value) >= min && Number(value) <= max;
            },
        );
}

const retentionYears = wholeNumber(
    "years",
    RETENTION_YEARS,
    "Enter the number of years",
);

const schema = Yup.object({
    residencyConfirmed: Yup.boolean(),
    patientData: retentionYears,
    visitRecords: retentionYears,
    auditLogs: retentionYears,
    financialRecords: retentionYears,
    withdrawalAction: Yup.string()
        .nullable()
        .required("Choose a default action"),
    // Checked only while it shows.
    coolingOffDays: Yup.string().when("withdrawalAction", {
        is: "SCHEDULED_DELETION",
        then: () =>
            wholeNumber(
                "days",
                COOLING_OFF_DAYS,
                "Enter the cooling-off window",
            ),
    }),
    exportFormats: Yup.array().min(1, "Select at least one export format"),
});

/**
 * The Regulatory & Compliance settings form (spec 0018). `onSave` runs the
 * (stubbed) request and returns the saved settings, which become the new
 * starting values; reject to keep the form filled.
 */
export function useRegulatorySettingsController({
    settings,
    onSave,
}: {
    settings: RegulatorySettings;
    onSave: (input: RegulatorySettingsInput) => Promise<RegulatorySettings>;
}) {
    const formik = useFormik<RegulatorySettingsValues>({
        initialValues: toValues(settings),
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            const saved = await onSave(toInput(values));
            helpers.resetForm({ values: toValues(saved) });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
