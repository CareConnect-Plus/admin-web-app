"use client";

import * as React from "react";
import { DownloadIcon } from "lucide-react";

import { CheckboxCardGroupField } from "@/components/form/checkbox-card-group-field";
import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SubmitButton } from "@/components/form/submit-button";
import { SectionCard } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import {
    REPORT_FORMATS,
    REPORT_SCOPES,
} from "@/features/compliance/complianceLabels";
import { useGenerateReportController } from "@/features/compliance/hooks/useGenerateReportController";
import { REPORT_SCOPE_KEYS } from "@/features/compliance/types";

const SCOPE_OPTIONS = REPORT_SCOPE_KEYS.map(key => ({
    value: key,
    label: REPORT_SCOPES[key].label,
    description: REPORT_SCOPES[key].description,
}));

const FORMAT_OPTIONS = REPORT_FORMATS.map(format => ({
    value: format,
    label: format,
}));

/**
 * The Generate NDPR Regulatory Report card (spec 0013): scope, format and
 * date range. Generate Report is never greyed out (docs/design.md); the
 * errors say what is missing.
 */
export function GenerateReportCard({
    showLog,
}: {
    /** Reads the report log again, from its first page. */
    showLog: () => void;
}) {
    const { formik, isLoading, today, problem } = useGenerateReportController({
        showLog,
    });
    const legendId = React.useId();

    return (
        <SectionCard title="Generate NDPR Regulatory Report">
            <Form formik={formik} className="gap-6">
                <CheckboxCardGroupField
                    label="Report Scope (Select at least one domain)"
                    columns={3}
                    options={SCOPE_OPTIONS}
                    field={formik.getFieldProps("scopes")}
                    meta={formik.getFieldMeta("scopes")}
                    helpers={formik.getFieldHelpers("scopes")}
                />

                <div className="grid gap-6 lg:grid-cols-2">
                    <RadioCardField
                        label="Export Format"
                        columns={2}
                        bordered
                        options={FORMAT_OPTIONS}
                        field={formik.getFieldProps("format")}
                        meta={formik.getFieldMeta("format")}
                        helpers={formik.getFieldHelpers("format")}
                    />

                    <fieldset
                        aria-labelledby={legendId}
                        className="flex min-w-0 flex-col gap-1.5"
                    >
                        <legend
                            id={legendId}
                            className="text-foreground mb-1.5 text-sm font-medium"
                        >
                            Audit Reporting Date Range
                        </legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <DateField
                                label="From date"
                                labelHidden
                                placeholder="From"
                                maxDate={formik.values.to ?? today}
                                field={formik.getFieldProps("from")}
                                meta={formik.getFieldMeta("from")}
                                helpers={formik.getFieldHelpers("from")}
                            />
                            <DateField
                                label="To date"
                                labelHidden
                                placeholder="To"
                                minDate={formik.values.from ?? undefined}
                                maxDate={today}
                                field={formik.getFieldProps("to")}
                                meta={formik.getFieldMeta("to")}
                                helpers={formik.getFieldHelpers("to")}
                            />
                        </div>
                    </fieldset>
                </div>

                {problem === "unanswered" ? (
                    <Alert
                        tone="warning"
                        title="We could not confirm the report was generated."
                    >
                        Check the log below before trying again.
                    </Alert>
                ) : (
                    problem && <Alert>{problem.refused}</Alert>
                )}

                <div className="flex justify-end">
                    <SubmitButton formik={formik} loading={isLoading} size="lg">
                        <DownloadIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Generate Report
                    </SubmitButton>
                </div>
            </Form>
        </SectionCard>
    );
}
