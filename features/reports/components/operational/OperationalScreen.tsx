"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { DownloadIcon, FileTextIcon } from "lucide-react";
import { parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ListBoundary } from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import {
    reportsMutations,
    reportsQueries,
} from "@/features/reports/api/reportsQueries";
import {
    CARE_VIEWS,
    CareFigures,
} from "@/features/reports/components/operational/reportViews";
import {
    PAGE_SIZE,
    PagedReport,
    useReportPage,
} from "@/features/reports/components/PagedReport";
import {
    FigureGroup,
    FilterBar,
    FilterSelect,
    SegmentedControl,
} from "@/features/reports/components/ReportBits";
import { ReportPart } from "@/features/reports/components/ReportPart";
import {
    REPORT_PERIODS,
    windowForPeriod,
    type ReportPeriod,
} from "@/features/reports/lib/period";
import { CARE_REPORTS, type CareReport } from "@/features/reports/types";
import { isAccessDenied } from "@/lib/api/errors";
import { downloadBlob } from "@/lib/csv";
import { notify } from "@/lib/notify";

const TYPES = CARE_REPORTS.map(value => ({
    value,
    label: CARE_VIEWS[value].label,
}));

const PARAMS = {
    report: parseAsStringLiteral(CARE_REPORTS).withDefault("visits"),
    period: parseAsStringLiteral(REPORT_PERIODS.map(p => p.value)).withDefault(
        "monthly",
    ),
};

/**
 * Operational & Care Delivery Reports (spec 0014): pick a report and a
 * period, then read its four figures and its table. The choices live in the
 * URL, so a refresh or a shared link opens the same report.
 */
export function OperationalScreen() {
    return (
        <ListBoundary label="operational reports">
            <Reports />
        </ListBoundary>
    );
}

function Reports() {
    const [{ report, period }, setParams] = useQueryStates(PARAMS);
    return (
        <Report
            report={report}
            period={period}
            filters={
                <FilterBar>
                    <SegmentedControl
                        label="Report Type"
                        value={report}
                        options={TYPES}
                        onChange={next => void setParams({ report: next })}
                    />
                    <FilterSelect<ReportPeriod>
                        label="Date Range"
                        value={period}
                        options={REPORT_PERIODS}
                        onChange={next => void setParams({ period: next })}
                    />
                </FilterBar>
            }
        />
    );
}

function Report<R extends CareReport>({
    report,
    period,
    filters,
}: {
    report: R;
    period: ReportPeriod;
    filters: React.ReactNode;
}) {
    const view = CARE_VIEWS[report];
    const window = windowForPeriod(period);
    const [page, setPage] = useReportPage(
        `${report}/${window.from}/${window.to}`,
    );
    const summary = useQuery(reportsQueries.careSummary(report, window));
    const rows = useQuery(
        reportsQueries.careRows(report, {
            ...window,
            page: page - 1,
            size: PAGE_SIZE,
        }),
    );
    const exporting = useMutation(reportsMutations.exportCare());

    // What may be on screen: nothing is left of a part the server refuses.
    const shownRows = isAccessDenied(rows.error) ? undefined : rows.data;
    const shownSummary = isAccessDenied(summary.error)
        ? undefined
        : summary.data;

    const exportCsv = () => {
        if (shownRows?.totalItems === 0) {
            notify.info("There is nothing to export for this period.");
            return;
        }
        exporting.mutate(
            { report, window },
            {
                onSuccess: file => {
                    downloadBlob(
                        `${view.file}-${window.from}-to-${window.to}.csv`,
                        file,
                    );
                    notify.success(
                        "Report exported",
                        "Check your downloads folder for the CSV file.",
                    );
                },
            },
        );
    };

    const absent = [
        ...new Set([
            ...(shownSummary?.absent ?? []),
            ...(shownRows?.absent ?? []),
        ]),
    ];

    return (
        <>
            <PageHeader
                title="Operational & Care Delivery Reports"
                description="Review service performance, visit execution, patient outcomes, missed visits, and incident trends."
                actions={
                    <Button
                        size="lg"
                        onClick={exportCsv}
                        loading={exporting.isPending}
                        // Until the rows are in, it cannot tell if there are any.
                        disabled={!shownRows}
                    >
                        <DownloadIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Export CSV
                    </Button>
                }
            />

            {filters}

            <RefreshNotice queries={[summary, rows]} />
            {absent.length > 0 && (
                <Alert
                    tone="warning"
                    title="Some details are missing from this report"
                >
                    {`The server did not send: ${absent.join(", ")}.`}
                </Alert>
            )}

            <ReportPart query={summary} label="the report figures">
                {({ value }) => (
                    <FigureGroup columns={4}>
                        <CareFigures figures={view.figures(value)} />
                    </FigureGroup>
                )}
            </ReportPart>

            <PagedReport
                title={view.title}
                description={view.description}
                label="this report"
                query={rows}
                page={page}
                onPageChange={setPage}
                columns={view.columns}
                empty={
                    <EmptyState
                        icon={FileTextIcon}
                        title="No report available"
                        text={view.emptyText}
                        className="min-h-96"
                    />
                }
            />
        </>
    );
}
