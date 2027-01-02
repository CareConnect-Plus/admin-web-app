"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRightIcon, HeartPulseIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    FiltersPopover,
    tableFilter,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { clinicalQueries } from "@/features/clinical/api/clinicalQueries";
import {
    NOT_RECORDED,
    StateBadge,
    clinicalStyle,
    patientTitle,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import {
    BARCODE_STATUS,
    EMAR_STATUS,
    NO_SCAN,
} from "@/features/clinical/components/clinicalStatus";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import type { DoseRow, DoseStatus } from "@/features/clinical/types";
import { NotYet, PersonCell } from "@/features/finance/components/FinanceBits";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDate, formatTime } from "@/lib/format";

const TABS: readonly ClinicalTab<DoseStatus>[] = [
    { value: "all", label: "All" },
    { value: "administered", label: "Administered", status: "ADMINISTERED" },
    { value: "missed", label: "Missed", status: "MISSED" },
    { value: "pending", label: "Pending", status: "PENDING" },
    { value: "blocked", label: "Blocked", status: "BLOCKED" },
];

const FILTERS = { range: tableFilter.isoDateRange() };

const COLUMNS: DataTableColumn<DoseRow>[] = [
    {
        id: "patient",
        header: "Patient Name",
        cell: dose => <span className="font-medium">{patientTitle(dose)}</span>,
        secondary: dose => dose.patientName && dose.patientCode,
        rowLink: true,
        className: "min-w-40",
    },
    {
        id: "medication",
        header: "Medication Name",
        cell: dose => dose.medication || NOT_RECORDED,
        secondary: dose => dose.dosage,
        className: "whitespace-nowrap",
    },
    {
        id: "visit",
        header: "Visit ID",
        cell: dose => dose.visitRef || <NotYet label="No visit recorded" />,
        className: "whitespace-nowrap",
    },
    {
        id: "scheduled",
        header: "Scheduled",
        cell: dose =>
            dose.scheduledAt ? formatDate(dose.scheduledAt) : NOT_RECORDED,
        secondary: dose => dose.scheduledAt && formatTime(dose.scheduledAt),
        className: "whitespace-nowrap",
    },
    {
        id: "barcode",
        header: "Barcode Scan",
        cell: dose =>
            dose.barcodeStatus
                ? clinicalStyle(BARCODE_STATUS, dose.barcodeStatus).label
                : NO_SCAN,
        className: "whitespace-nowrap",
    },
    {
        id: "time",
        header: "Administered",
        cell: dose => {
            if (dose.status !== "ADMINISTERED") return "Not administered";
            return dose.recordedAt ? formatTime(dose.recordedAt) : NOT_RECORDED;
        },
        className: "whitespace-nowrap",
    },
    {
        id: "carer",
        header: "Carer",
        cell: dose =>
            dose.carerName ? (
                <PersonCell name={dose.carerName} />
            ) : (
                <NotYet label="No carer recorded" />
            ),
    },
    {
        id: "status",
        header: "Status",
        cell: dose => <StateBadge styles={EMAR_STATUS} value={dose.status} />,
    },
];

/**
 * eMAR / Medication (spec 0011): the figures, any interaction awaiting a
 * clinician, and every dose. It asks again every minute while it is open, so a
 * newly blocked dose shows soon.
 */
export function EmarScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="eMAR / Medication"
                description="Review medication administration, missed doses and interaction flags across all patients."
            />
            <ListBoundary label="medication doses">
                <Doses />
            </ListBoundary>
        </div>
    );
}

function Doses() {
    const params = useTableParams({
        prefix: "emar",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const summary = useQuery(clinicalQueries.emarSummary());
    const list = useQuery(
        clinicalQueries.doses({
            ...listParams(TABS, params, search.search),
            ...params.filters.range,
        }),
    );
    const waiting = isAccessDenied(summary.error)
        ? 0
        : (summary.data?.pendingInteractions ?? 0);

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            {waiting > 0 && (
                <Alert
                    tone="danger"
                    title={`${plural(waiting, "interaction", "interactions")} awaiting a clinician’s decision`}
                    action={
                        <Button
                            variant="link"
                            className="text-danger h-auto p-0"
                            onClick={() => {
                                search.clear();
                                void params.setView({
                                    tab: "blocked",
                                    filters: params.defaultFilters,
                                });
                            }}
                        >
                            Review blocked doses
                            <ArrowRightIcon
                                data-icon="inline-end"
                                aria-hidden="true"
                            />
                        </Button>
                    }
                >
                    The carer cannot complete a blocked dose until a clinician
                    decides. Other visit activities may continue.
                </Alert>
            )}
            <ClinicalFigures
                label="medication figures"
                query={summary}
                figures={[
                    {
                        label: "Scheduled doses",
                        value: s => s.scheduledToday,
                        hint: "Today",
                    },
                    {
                        label: "Administered",
                        value: s => s.administeredToday,
                        hint: "Today",
                    },
                    {
                        label: "Missed doses",
                        value: s => s.missedToday,
                        hint: "Today",
                    },
                    {
                        // ASSUMED: this counts every day, not only today.
                        label: "Pending interaction flags",
                        value: s => s.pendingInteractions,
                        hint: "Awaiting a decision",
                    },
                ]}
            />
            <ClinicalList
                label="Medication doses"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search doses"
                tabs={TABS}
                note={
                    params.tab === "blocked" &&
                    "This list can include doses already decided. Open a dose to check."
                }
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter medication doses"
                    >
                        {formik => (
                            <DateRangeField
                                label="Scheduled date"
                                field={formik.getFieldProps("range")}
                                meta={formik.getFieldMeta("range")}
                                helpers={formik.getFieldHelpers("range")}
                            />
                        )}
                    </FiltersPopover>
                }
                columns={COLUMNS}
                getRowId={dose => dose.id}
                getRowHref={dose =>
                    `/clinical/emar/${encodeURIComponent(dose.id)}`
                }
                empty={{
                    icon: HeartPulseIcon,
                    title: "No medication doses yet",
                    text: "Scheduled doses will appear here once a care plan with medication is approved.",
                }}
            />
        </>
    );
}
