"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { useFormik } from "formik";
import * as Yup from "yup";

import { complianceMutations } from "@/features/compliance/api/complianceQueries";
import { latestReportEnd, reportFileName } from "@/features/compliance/rules";
import type {
    ReportFormat,
    ReportInput,
    ReportRun,
    ReportScope,
} from "@/features/compliance/types";
import { toApiClientError } from "@/lib/api/errors";
import { downloadBlob } from "@/lib/csv";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";

export type GenerateReportValues = {
    scopes: string[];
    format: string | null;
    /** ISO dates, YYYY-MM-DD. */
    from: string | null;
    to: string | null;
};

/** Why no report came back: no answer at all, or the API's own words. */
export type GenerateProblem = "unanswered" | { refused: string };

const EMPTY: GenerateReportValues = {
    scopes: [],
    format: null,
    from: null,
    to: null,
};

/**
 * The Generate NDPR Regulatory Report form (spec 0013). A report is asked for
 * once for each press, then its file downloads. The form empties as soon as the
 * report is made, whatever happens to the file, so it is never made twice.
 */
export function useGenerateReportController({
    showLog,
}: {
    /** Reads the report log again, from its first page. */
    showLog: () => void;
}) {
    const today = toIsoDate(new Date());
    const [problem, setProblem] = React.useState<GenerateProblem | null>(null);
    /** Until the file arrives or fails. Emptying the form ends `isSubmitting`. */
    const [busy, setBusy] = React.useState(false);
    const generating = useMutation(complianceMutations.generateReport());
    const downloading = useMutation({
        ...complianceMutations.downloadReport(),
        meta: { toast: false }, // Said below, with where to find the report.
    });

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
            )
            .test(
                "max-period",
                "Choose a period of 2 years or less",
                function (value) {
                    const { from } = this.parent as GenerateReportValues;
                    return !value || !from || value <= latestReportEnd(from);
                },
            ),
    });

    const download = async (run: ReportRun) => {
        try {
            const file = await downloading.mutateAsync(run);
            downloadBlob(reportFileName(run, file.type), file);
            notify.success(
                "Report generated",
                "Check your downloads folder for the file.",
            );
        } catch (thrown) {
            // The end of a session has its own toast.
            if (toApiClientError(thrown).code !== "SESSION_ENDED")
                notify.warning(
                    "Report generated, but the download failed",
                    "Download it from the log below.",
                );
        }
    };

    const formik = useFormik<GenerateReportValues>({
        initialValues: EMPTY,
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            setProblem(null);
            setBusy(true);
            const input: ReportInput = {
                scopes: values.scopes as ReportScope[],
                format: values.format as ReportFormat,
                from: values.from as string,
                to: values.to as string,
            };
            const made: ReportRun[] = [];
            const result = await sendOnce(
                async () => {
                    made.push(await generating.mutateAsync(input));
                },
                showLog,
                { onLost: () => setProblem("unanswered") },
            );
            if (typeof result === "object") setProblem(result);
            if (result === "saved") {
                helpers.resetForm();
                showLog();
                await download(made[0]);
            }
            setBusy(false);
        },
    });

    return { formik, isLoading: busy || formik.isSubmitting, today, problem };
}
