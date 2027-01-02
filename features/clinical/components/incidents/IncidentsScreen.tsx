"use client";

import { useQuery } from "@tanstack/react-query";
import { HeartPulseIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import { SelectField } from "@/components/form/select-field";
import {
    FiltersPopover,
    tableFilter,
    useTableParams,
    useTableSearch,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { clinicalQueries } from "@/features/clinical/api/clinicalQueries";
import {
    CardRow,
    NOT_RECORDED,
    PersonInline,
    RecordCard,
    StateBadge,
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
    INCIDENT_SEVERITY,
    INCIDENT_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import {
    INCIDENT_SEVERITIES,
    type IncidentRow,
    type IncidentStatus,
} from "@/features/clinical/types";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDate, formatTime, humanizeEnum } from "@/lib/format";

const TABS: readonly ClinicalTab<IncidentStatus>[] = [
    { value: "all", label: "All" },
    { value: "open", label: "Open", status: "OPEN" },
    { value: "review", label: "Under review", status: "UNDER_REVIEW" },
    { value: "resolved", label: "Resolved", status: "RESOLVED" },
];

const FILTERS = {
    severity: tableFilter.oneOf(INCIDENT_SEVERITIES),
    range: tableFilter.isoDateRange(),
};

const SEVERITY_OPTIONS = INCIDENT_SEVERITIES.map(value => ({
    value,
    label: INCIDENT_SEVERITY[value].label,
}));

/**
 * Incident Logs (spec 0011): the 48 hour warning, the figures, and every
 * incident as a card that opens its record.
 */
export function IncidentsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Incident Logs"
                description="Review incidents raised during visits and formally acknowledge their resolution."
            />
            <ListBoundary label="incidents">
                <Incidents />
            </ListBoundary>
        </div>
    );
}

function Incidents() {
    const params = useTableParams({
        prefix: "incidents",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const { severity, range } = params.filters;
    const summary = useQuery(clinicalQueries.incidentSummary());
    const list = useQuery(
        clinicalQueries.incidents({
            ...listParams(TABS, params, search.search),
            ...(severity ? { severity } : {}),
            ...range,
        }),
    );
    const overdue = isAccessDenied(summary.error)
        ? 0
        : (summary.data?.overdue ?? 0);

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            {overdue > 0 && (
                <Alert
                    tone="warning"
                    title={`${plural(overdue, "incident has", "incidents have")} been unresolved for more than 48 hours`}
                />
            )}
            <ClinicalFigures
                label="incident figures"
                query={summary}
                figures={[
                    {
                        label: "Total incidents",
                        value: s => s.total,
                        hint: "All incidents recorded",
                    },
                    {
                        label: "Open",
                        value: s => s.open,
                        hint: "Awaiting clinical manager review",
                    },
                    {
                        label: "Under review",
                        value: s => s.underReview,
                        hint: "Currently being reviewed",
                    },
                    {
                        label: "Resolved",
                        value: s => s.resolved,
                        hint: "Formally signed off",
                    },
                ]}
            />
            <ClinicalList
                label="Incidents"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search incidents"
                tabs={TABS}
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter incidents"
                    >
                        {formik => (
                            <>
                                <SelectField
                                    label="Severity"
                                    placeholder="Any severity"
                                    options={SEVERITY_OPTIONS}
                                    field={formik.getFieldProps("severity")}
                                    meta={formik.getFieldMeta("severity")}
                                    helpers={formik.getFieldHelpers("severity")}
                                />
                                <DateRangeField
                                    label="Date raised"
                                    field={formik.getFieldProps("range")}
                                    meta={formik.getFieldMeta("range")}
                                    helpers={formik.getFieldHelpers("range")}
                                />
                            </>
                        )}
                    </FiltersPopover>
                }
                getRowId={row => row.id}
                renderCard={row => <IncidentCard incident={row} />}
                empty={{
                    icon: HeartPulseIcon,
                    title: "No incidents logged yet",
                    text: "No incidents have been logged yet. Reported incidents will appear here for review and follow-up.",
                }}
            />
        </>
    );
}

/** One incident card; the whole card opens the incident. */
function IncidentCard({ incident }: { incident: IncidentRow }) {
    const type = incident.category
        ? humanizeEnum(incident.category)
        : NOT_RECORDED;
    const raisedAt = incident.reportedAt ?? incident.occurredAt;
    return (
        <RecordCard
            href={`/clinical/incidents/${encodeURIComponent(incident.id)}`}
            label={`${type}, ${incident.reference}`}
        >
            <span className="flex items-center justify-between gap-3">
                <StateBadge styles={INCIDENT_STATUS} value={incident.status} />
                <span className="text-foreground text-sm font-semibold">
                    {incident.reference}
                </span>
            </span>
            <span className="flex flex-col gap-2">
                <span className="flex items-center justify-between gap-3">
                    <span className="text-foreground truncate text-lg font-bold">
                        {type}
                    </span>
                    <StateBadge
                        styles={INCIDENT_SEVERITY}
                        value={incident.severity}
                        suffix="severity"
                    />
                </span>
                <span className="text-subtle-foreground text-sm">
                    {[patientTitle(incident), incident.visitRef]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
                {(incident.escalated || incident.overdue) && (
                    <IncidentFlags incident={incident} />
                )}
            </span>
            <span className="mt-auto flex flex-col gap-3">
                <CardRow label="Date:">
                    {raisedAt
                        ? `${formatDate(raisedAt)} · ${formatTime(raisedAt)}`
                        : NOT_RECORDED}
                </CardRow>
                <CardRow label="Reported by:">
                    {incident.reportedByName ? (
                        <PersonInline name={incident.reportedByName} />
                    ) : (
                        NOT_RECORDED
                    )}
                </CardRow>
            </span>
        </RecordCard>
    );
}

/** "Escalated" and "Over 48 hours", on the card and the record. */
export function IncidentFlags({
    incident: { escalated, overdue },
}: {
    incident: IncidentRow;
}) {
    return (
        <span className="flex flex-wrap gap-2">
            {escalated && <Badge tone="danger">Escalated</Badge>}
            {overdue && <Badge tone="warning">Over 48 hours</Badge>}
        </span>
    );
}
