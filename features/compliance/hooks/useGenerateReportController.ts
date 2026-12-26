"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    ReportFormat,
    ReportScope,
} from "@/features/compliance/stubs/reports";
import { toIsoDate } from "@/lib/format";

export type GenerateReportValues = {
    scopes: string[];
    format: string | null;
    /** ISO dates, YYYY-MM-DD. */
    from: string | null;
    to: string | null;
};

export type GenerateReportInput = {
    scopes: ReportScope[];
    format: ReportFormat;
    from: string;
    to: string;
};

const EMPTY: GenerateReportValues = {
    scopes: [],
    format: null,
    from: null,
    to: null,
};

/**
 * The Generate NDPR Regulatory Report form (spec 0013). ASSUMED rules: at
 * least one scope, one format, and a From and To date that are not in the
 * future, with To not before From. `onGenerate` runs the (stubbed) request;
 * the form resets once it resolves, and stays filled if it rejects.
 */
export function useGenerateReportController({
    onGenerate,
}: {
    onGenerate: (input: GenerateReportInput) => Promise<void>;
}) {
    const today = toIsoDate(new Date());

    const schema = Yup.object({
        scopes: Yup.array().min(1, "Select at least one report scope"),
        format: Yup.string().nullable().required("Choose an export format"),
        from: Yup.string()
            .nullable()
            .required("Choose a start date")
            .test(
                "not-future",
                "The start date cannot be in the future",
                value => !value || value <= today,
            ),
        to: Yup.string()
            .nullable()
            .required("Choose an end date")
            .test(
                "not-future",
                "The end date cannot be in the future",
                value => !value || value <= today,
            )
            .test(
                "after-from",
                "The end date cannot be before the start date",
                function (value) {
                    const { from } = this.parent as GenerateReportValues;
                    return !value || !from || value >= from;
                },
            ),
    });

    const formik = useFormik<GenerateReportValues>({
        initialValues: EMPTY,
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            await onGenerate({
                scopes: values.scopes as ReportScope[],
                format: values.format as ReportFormat,
                from: values.from as string,
                to: values.to as string,
            });
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting, today };
}
