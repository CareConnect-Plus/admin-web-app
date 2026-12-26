"use client";

import * as React from "react";
import { WalletIcon } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExportButton } from "@/features/finance/components/FinanceBits";
import {
    CollectionView,
    EarningsView,
    exportCollection,
    exportEarnings,
    exportRevenue,
    RevenueView,
} from "@/features/finance/components/reports/ReportViews";
import {
    collectionReport,
    earningsReport,
    REPORT_PATIENTS,
    REPORT_PERIODS,
    revenueReport,
    type ReportPeriod,
    type ReportType,
} from "@/features/finance/stubs/reports";

const TYPES: { value: ReportType; label: string }[] = [
    { value: "revenue", label: "Revenue Summary" },
    { value: "earnings", label: "Earnings Payout" },
    { value: "collection", label: "Collection Performance" },
];

const ALL_PATIENTS = "all";

const PATIENT_OPTIONS = [
    { value: ALL_PATIENTS, label: "All patients" },
    ...REPORT_PATIENTS.map(p => ({ value: p.id, label: p.name })),
];

const PARAMS = {
    report: parseAsStringLiteral(TYPES.map(t => t.value)).withDefault(
        "revenue",
    ),
    period: parseAsStringLiteral(REPORT_PERIODS.map(p => p.value)).withDefault(
        "monthly",
    ),
    patient: parseAsString,
};

/**
 * Financial Reporting (spec 0010): pick a report, a period and a patient,
 * then read its totals, chart and ledger. The choices live in the URL, so a
 * refresh or a shared link opens the same report. UI only.
 */
export function FinancialReportsScreen() {
    const [params, setParams] = useQueryStates(PARAMS);
    const panelId = React.useId();
    const typeLabelId = React.useId();

    // An unknown patient in the URL falls back to everyone.
    const patientId = REPORT_PATIENTS.some(p => p.id === params.patient)
        ? params.patient
        : null;
    const filter = { period: params.period, patientId };

    const revenue = revenueReport(filter); // STUB: becomes the report query
    const earnings = earningsReport(filter); // STUB:
    const collection = collectionReport(filter); // STUB:

    const isEmpty = {
        revenue: revenue.rows.length === 0,
        earnings: earnings.rows.length === 0,
        collection: collection.rows.length === 0,
    }[params.report];

    const exportCsv = () => {
        if (params.report === "revenue") exportRevenue(revenue);
        else if (params.report === "earnings") exportEarnings(earnings);
        else exportCollection(collection);
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Financial Reporting"
                description="Generate period-based revenue, carer payout, and collection performance reports with zero clinical data exposure."
                actions={<ExportButton onExport={exportCsv} />}
            />

            <Tabs
                value={params.report}
                onValueChange={next =>
                    void setParams({ report: next as ReportType })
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
                            options={REPORT_PERIODS}
                            onChange={next =>
                                void setParams({
                                    period: next as ReportPeriod,
                                })
                            }
                        />
                        <FilterSelect
                            label="Filter by Patient"
                            value={patientId ?? ALL_PATIENTS}
                            options={PATIENT_OPTIONS}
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
                    {params.report === "revenue" && (
                        <RevenueView report={revenue} period={params.period} />
                    )}
                    {params.report === "earnings" && (
                        <EarningsView
                            report={earnings}
                            period={params.period}
                        />
                    )}
                    {params.report === "collection" && (
                        <CollectionView report={collection} />
                    )}
                    {isEmpty && (
                        <div className="border-border bg-card flex min-h-106 items-center justify-center rounded-xl border shadow-sm">
                            <EmptyState
                                icon={WalletIcon}
                                title="No financial records found for this period"
                                text="There are no posted invoices, carer settlements, or direct debit runs recorded in this timeframe."
                            />
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}

/** A labelled select above the report, such as the reporting period. */
function FilterSelect({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: readonly { value: string; label: string }[];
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
        </div>
    );
}
