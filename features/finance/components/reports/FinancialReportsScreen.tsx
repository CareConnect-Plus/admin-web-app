"use client";

import * as React from "react";
import {
    useMutation,
    useQuery,
    type UseQueryResult,
} from "@tanstack/react-query";
import { WalletIcon } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import {
    AccessDeniedState,
    EmptyState,
    Loaded,
} from "@/components/patterns/states";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListBoundary } from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { patientOptions } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import type { ReportParams } from "@/features/finance/api/financeApi";
import {
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import { period } from "@/features/finance/components/FinanceKit";
import {
    CollectionView,
    EarningsView,
    RevenueView,
} from "@/features/finance/components/reports/ReportViews";
import { usePatientChoices } from "@/features/finance/hooks/usePatientChoices";
import {
    REPORT_PERIODS,
    periodSoFar,
    type ReportPeriod,
} from "@/features/finance/lib/days";
import { REPORTS, type ReportName } from "@/features/finance/types";
import { isAccessDenied } from "@/lib/api/errors";
import { downloadBlob } from "@/lib/csv";
import { notify } from "@/lib/notify";

const TYPES: { value: ReportName; label: string }[] = [
    { value: "revenue", label: "Revenue Summary" },
    { value: "earnings", label: "Earnings Payout" },
    { value: "collections", label: "Collection Performance" },
];
const PERIODS: { value: ReportPeriod; label: string }[] = [
    { value: "weekly", label: "This week so far" },
    { value: "monthly", label: "This month so far" },
    { value: "quarterly", label: "This quarter so far" },
];
const ALL_PATIENTS = "all";

const PARAMS = {
    report: parseAsStringLiteral(REPORTS).withDefault("revenue"),
    period: parseAsStringLiteral(REPORT_PERIODS).withDefault("monthly"),
    patient: parseAsString,
};

/**
 * Financial Reporting (spec 0010 AC-27): pick a report, a period and a
 * patient, then read its totals, chart and ledger. The choices live in the
 * URL, so a refresh or a shared link opens the same report.
 */
export function FinancialReportsScreen() {
    return (
        <ListBoundary label="financial reports">
            <Reports />
        </ListBoundary>
    );
}

function Reports() {
    const [params, setParams] = useQueryStates(PARAMS);
    const panelId = React.useId();
    const typeLabelId = React.useId();
    const patients = usePatientChoices();
    const exporting = useMutation(financeMutations.exportReport());

    const patientChoices = [
        { value: ALL_PATIENTS, label: "All patients" },
        ...patientOptions(patients.options),
        // From a link, and not in the list (yet).
        ...(params.patient &&
        !patients.options.some(({ id }) => id === params.patient)
            ? [{ value: params.patient, label: "Selected patient" }]
            : []),
    ];
    const filter: ReportParams = {
        ...periodSoFar(params.period),
        ...(params.patient ? { patientId: params.patient } : {}),
    };
    const exportCsv = () =>
        exporting.mutate(
            { report: params.report, params: filter },
            {
                onSuccess: file => {
                    downloadBlob(
                        `${params.report}-${filter.from}-to-${filter.to}.csv`,
                        file,
                    );
                    notify.success(
                        "Report exported",
                        "Check your downloads folder for the CSV file.",
                    );
                },
            },
        );

    return (
        <>
            <PageHeader
                title="Financial Reporting"
                description="Read the revenue, carer pay and collection figures for a period. No clinical details are shown."
                actions={
                    <ExportButton
                        onExport={exportCsv}
                        loading={exporting.isPending}
                    />
                }
            />

            <Tabs
                value={params.report}
                onValueChange={next =>
                    void setParams({ report: next as ReportName })
                }
                className="gap-8"
            >
                <div className="border-border bg-card flex flex-wrap items-end justify-between gap-x-8 gap-y-5 rounded-xl border px-6 py-5 shadow-sm">
                    <div className="flex min-w-0 flex-col gap-2">
                        <span
                            id={typeLabelId}
                            className="text-foreground text-sm font-medium"
                        >
                            Report Type
                        </span>
                        <TabsList
                            aria-labelledby={typeLabelId}
                            className="h-11 max-w-full justify-start overflow-x-auto"
                        >
                            {TYPES.map(type => (
                                <TabsTrigger
                                    key={type.value}
                                    value={type.value}
                                    aria-controls={panelId}
                                    className="px-3.5"
                                >
                                    {type.label}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </div>
                    <div className="grid w-full gap-4 sm:w-auto sm:grid-cols-[225px_225px]">
                        <FilterSelect
                            label="Reporting Period"
                            value={params.period}
                            options={PERIODS}
                            onChange={next =>
                                void setParams({
                                    period: next as ReportPeriod,
                                })
                            }
                        />
                        <FilterSelect
                            label="Filter by Patient"
                            value={params.patient ?? ALL_PATIENTS}
                            options={patientChoices}
                            hint={patients.hint}
                            onChange={next =>
                                void setParams({
                                    patient:
                                        next === ALL_PATIENTS ? null : next,
                                })
                            }
                        />
                    </div>
                </div>

                {/* One panel for every tab; its value follows the active report. */}
                <TabsContent
                    value={params.report}
                    id={panelId}
                    tabIndex={-1}
                    className="flex flex-col gap-8 outline-none"
                >
                    {params.report === "revenue" && <Revenue filter={filter} />}
                    {params.report === "earnings" && (
                        <Earnings filter={filter} />
                    )}
                    {params.report === "collections" && (
                        <Collections filter={filter} />
                    )}
                </TabsContent>
            </Tabs>
        </>
    );
}

/* Each asks only for its own report. */
function Revenue({ filter }: { filter: ReportParams }) {
    const query = useQuery(financeQueries.revenueReport(filter));
    return (
        <Report query={query}>
            {report => <RevenueView report={report} />}
        </Report>
    );
}
function Earnings({ filter }: { filter: ReportParams }) {
    const query = useQuery(financeQueries.earningsReport(filter));
    return (
        <Report query={query}>
            {report => <EarningsView report={report} />}
        </Report>
    );
}
function Collections({ filter }: { filter: ReportParams }) {
    const query = useQuery(financeQueries.collectionReport(filter));
    return (
        <Report query={query}>
            {report => <CollectionView report={report} />}
        </Report>
    );
}

/** A report with the days it covers, or its loading, failed and empty states. */
function Report<
    Data extends { from: string; to: string; rows: readonly unknown[] },
>({
    query,
    children,
}: {
    query: UseQueryResult<Data>;
    children: (report: Data) => React.ReactNode;
}) {
    if (isAccessDenied(query.error))
        return (
            <div className="border-border bg-card rounded-xl border">
                <AccessDeniedState />
            </div>
        );
    return (
        <>
            <RefreshNotice queries={[query]} />
            <Loaded query={query} label="this report">
                {report => (
                    <>
                        <p className="text-muted-foreground text-sm">
                            {`Figures from ${period(report.from, report.to)}`}
                        </p>
                        {children(report)}
                        {report.rows.length === 0 && (
                            <div className="border-border bg-card flex min-h-106 items-center justify-center rounded-xl border shadow-sm">
                                <EmptyState
                                    icon={WalletIcon}
                                    title="No financial records found for this period"
                                    text="Nothing was recorded for these dates and this patient choice."
                                />
                            </div>
                        )}
                    </>
                )}
            </Loaded>
        </>
    );
}

/** A labelled select above the report, such as the reporting period. */
function FilterSelect({
    label,
    value,
    options,
    hint,
    onChange,
}: {
    label: string;
    value: string;
    options: readonly { value: string; label: string }[];
    /** Under the select, such as that its list could not load. */
    hint?: string;
    onChange: (value: string) => void;
}) {
    const labelId = React.useId();
    const labelOf = (v: unknown) =>
        options.find(option => option.value === v)?.label ?? "";

    return (
        <div className="flex min-w-0 flex-col gap-2">
            <span id={labelId} className="text-foreground text-sm font-medium">
                {label}
            </span>
            <Select
                value={value}
                onValueChange={next => {
                    if (typeof next === "string") onChange(next);
                }}
            >
                <SelectTrigger aria-labelledby={labelId} className="h-11">
                    <SelectValue>{labelOf}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {options.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {hint && <p className="text-muted-foreground text-sm">{hint}</p>}
        </div>
    );
}
