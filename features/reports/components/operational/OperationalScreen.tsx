"use client";

import * as React from "react";
import { DownloadIcon, FileTextIcon } from "lucide-react";
import { parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import {
    ReportTable,
    type ReportColumn,
} from "@/components/patterns/report-table";
import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import {
    CARER_COLUMNS,
    CARER_CSV,
    CarerFigures,
    INCIDENT_COLUMNS,
    INCIDENT_CSV,
    IncidentFigures,
    MISSED_COLUMNS,
    MISSED_CSV,
    MissedFigures,
    OUTCOME_COLUMNS,
    OUTCOME_CSV,
    OutcomeFigures,
    VISIT_COLUMNS,
    VISIT_CSV,
    VisitFigures,
} from "@/features/reports/components/operational/reportViews";
import {
    FigureGroup,
    FilterBar,
    FilterSelect,
    SegmentedControl,
} from "@/features/reports/components/ReportBits";
import {
    REPORT_PERIODS,
    today,
    type ReportPeriod,
} from "@/features/reports/lib/period";
import {
    carerActivityReport,
    incidentSummaryReport,
    missedVisitsReport,
    patientOutcomesReport,
    visitSummaryReport,
    type OperationalReportType,
} from "@/features/reports/stubs/operational";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import { notify } from "@/lib/notify";

const TYPES: { value: OperationalReportType; label: string }[] = [
    { value: "visits", label: "Visit summary" },
    { value: "carers", label: "Carer activity" },
    { value: "outcomes", label: "Patient outcomes" },
    { value: "missed", label: "Missed visits" },
    { value: "incidents", label: "Incident summary" },
];

const PARAMS = {
    report: parseAsStringLiteral(TYPES.map(t => t.value)).withDefault("visits"),
    period: parseAsStringLiteral(REPORT_PERIODS.map(p => p.value)).withDefault(
        "monthly",
    ),
};

/** What one report shows: its figures, table copy, columns and CSV export. */
type ReportSection<Row> = {
    figures: React.ReactNode;
    title: string;
    description: string;
    emptyText: string;
    file: string;
    columns: readonly ReportColumn<Row>[];
    csv: readonly CsvColumn<Row>[];
    rows: readonly Row[];
    getRowId: (row: Row) => string;
};

/** A report, rendered: its figures and table, and how to export it. */
type Rendered = {
    figures: React.ReactNode;
    table: React.ReactNode;
    /** Downloads the rows; false when there were none. */
    exportCsv: (period: ReportPeriod) => boolean;
};

function render<Row>(section: ReportSection<Row>): Rendered {
    return {
        figures: section.figures,
        table: (
            <ReportTable
                title={section.title}
                description={section.description}
                columns={section.columns}
                rows={section.rows}
                getRowId={section.getRowId}
                empty={
                    <EmptyState
                        icon={FileTextIcon}
                        title="No report available"
                        text={section.emptyText}
                        className="min-h-96"
                    />
                }
            />
        ),
        exportCsv: period => {
            if (section.rows.length === 0) return false;
            // STUB: the export endpoint replaces this download of the rows on screen.
            downloadCsv(
                `${section.file}-${period}-${today()}.csv`,
                section.csv,
                section.rows,
            );
            return true;
        },
    };
}

/** The active report for `period`. */
function reportFor(
    type: OperationalReportType,
    period: ReportPeriod,
): Rendered {
    switch (type) {
        case "visits": {
            const report = visitSummaryReport(period); // STUB: becomes the report query
            return render({
                figures: <VisitFigures report={report} />,
                title: "Visit Summary",
                description:
                    "Scheduled vs. actual visit execution, task completion, and punctuality status.",
                emptyText:
                    "Visit summary reports will appear here once visits have been recorded for the selected period.",
                file: "visit-summary",
                columns: VISIT_COLUMNS,
                csv: VISIT_CSV,
                rows: report.rows,
                getRowId: row => row.visitId,
            });
        }
        case "carers": {
            const report = carerActivityReport(period); // STUB:
            return render({
                figures: <CarerFigures report={report} />,
                title: "Carer Activity Summary",
                description:
                    "Workforce utilization, punctuality %, and total care hours delivered (financial pay rates excluded).",
                emptyText:
                    "Carer activity will appear here once carers have scheduled visits in the selected period.",
                file: "carer-activity",
                columns: CARER_COLUMNS,
                csv: CARER_CSV,
                rows: report.rows,
                getRowId: row => row.carer.id,
            });
        }
        case "outcomes": {
            const report = patientOutcomesReport(period); // STUB:
            return render({
                figures: <OutcomeFigures report={report} />,
                title: "Patient Outcomes Summary",
                description:
                    "Care plan milestone progress, ADL completion, and clinical escalation status.",
                emptyText:
                    "Patient outcomes will appear here once care plans have activity in the selected period.",
                file: "patient-outcomes",
                columns: OUTCOME_COLUMNS,
                csv: OUTCOME_CSV,
                rows: report.rows,
                getRowId: row => row.patient.id,
            });
        }
        case "missed": {
            const report = missedVisitsReport(period); // STUB:
            return render({
                figures: <MissedFigures report={report} />,
                title: "Missed Visits Log",
                description:
                    "Unattended visits, documented root causes, and relief/rescheduling follow-up.",
                emptyText: "No visits were missed in the selected period.",
                file: "missed-visits",
                columns: MISSED_COLUMNS,
                csv: MISSED_CSV,
                rows: report.rows,
                getRowId: row => row.visitId,
            });
        }
        case "incidents": {
            const report = incidentSummaryReport(period); // STUB:
            return render({
                figures: <IncidentFigures report={report} />,
                title: "Incident Summary",
                description:
                    "Safety events, clinical escalations, severity grading, and investigation status.",
                emptyText: "No incidents were logged in the selected period.",
                file: "incident-summary",
                columns: INCIDENT_COLUMNS,
                csv: INCIDENT_CSV,
                rows: report.rows,
                getRowId: row => row.incidentId,
            });
        }
    }
}

/**
 * Operational & Care Delivery Reports (spec 0014): pick a report and a
 * period, then read its four figures and its table. The choices live in the
 * URL, so a refresh or a shared link opens the same report. UI only.
 */
export function OperationalScreen() {
    const [params, setParams] = useQueryStates(PARAMS);
    const report = reportFor(params.report, params.period);

    const exportCsv = () => {
        if (!report.exportCsv(params.period)) {
            notify.info("There is nothing to export for this period.");
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Operational & Care Delivery Reports"
                description="Review service performance, visit execution, patient outcomes, missed visits, and incident trends."
                actions={
                    <Button size="lg" onClick={exportCsv}>
                        <DownloadIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Export CSV
                    </Button>
                }
            />

            <FilterBar>
                <SegmentedControl
                    label="Report Type"
                    value={params.report}
                    options={TYPES}
                    onChange={report => void setParams({ report })}
                />
                <FilterSelect<ReportPeriod>
                    label="Date Range"
                    value={params.period}
                    options={REPORT_PERIODS}
                    onChange={period => void setParams({ period })}
                />
            </FilterBar>

            <FigureGroup columns={4}>{report.figures}</FigureGroup>

            {/* A new report or period starts again on page 1. */}
            <React.Fragment key={`${params.report}-${params.period}`}>
                {report.table}
            </React.Fragment>
        </div>
    );
}
