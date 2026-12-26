"use client";

import { HeartPulseIcon } from "lucide-react";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
    CardRow,
    RecordCard,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import {
    INCIDENT_SEVERITY,
    INCIDENT_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import {
    INCIDENTS_NOW,
    INCIDENTS_STUB,
    INCIDENT_THRESHOLD_HOURS,
    isOverdueIncident,
    type Incident,
} from "@/features/clinical/stubs/incidents";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { formatDate, formatTime } from "@/lib/format";

const TABS: FinanceTab<Incident>[] = [
    { value: "all", label: "All" },
    { value: "open", label: "Open", match: i => i.status === "OPEN" },
    {
        value: "review",
        label: "Under review",
        match: i => i.status === "UNDER_REVIEW",
    },
    {
        value: "resolved",
        label: "Resolved",
        match: i => i.status === "RESOLVED",
    },
];

const href = (i: Incident) =>
    `/clinical/incidents/${encodeURIComponent(i.ref)}`;

/**
 * Incident Logs (spec 0011): the 48 hour warning, status totals, and every
 * incident as a card that opens its detail. UI only.
 */
export function IncidentsScreen() {
    const rows = INCIDENTS_STUB; // STUB: becomes the incidents query
    const count = (status: Incident["status"]) =>
        rows.filter(i => i.status === status).length;
    const overdue = rows.filter(i => isOverdueIncident(i, INCIDENTS_NOW));

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Incident Logs"
                description="Review incidents raised during visits and formally acknowledge their resolution."
            />

            {overdue.length > 0 && (
                <Alert
                    tone="warning"
                    title={`${plural(overdue.length, "unresolved incident", "unresolved incidents")} exceeded the ${INCIDENT_THRESHOLD_HOURS}-hour threshold`}
                />
            )}

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Total incidents"
                    value={rows.length}
                    hint="All incidents recorded"
                />
                <MetricCard
                    label="Open"
                    value={count("OPEN")}
                    hint="Awaiting clinical manager review"
                />
                <MetricCard
                    label="Under review"
                    value={count("UNDER_REVIEW")}
                    hint="Currently being reviewed"
                />
                <MetricCard
                    label="Resolved"
                    value={count("RESOLVED")}
                    hint="Formally signed off"
                />
            </MetricGroup>

            <FinanceTable
                label="Incidents"
                prefix="incidents"
                tabs={TABS}
                rows={rows}
                pageSize={6}
                getRowId={i => i.ref}
                getRowHref={href}
                getDate={i => i.raisedAt}
                dateLabel="Date raised"
                renderCard={i => <IncidentCard incident={i} />}
                empty={{
                    icon: HeartPulseIcon,
                    title: "No incidents logged yet",
                    text: "No incidents have been logged yet. Reported incidents will appear here for review and follow-up.",
                }}
            />
        </div>
    );
}

/** One incident card; the whole card opens the incident. */
function IncidentCard({ incident: i }: { incident: Incident }) {
    const severity = INCIDENT_SEVERITY[i.severity];
    return (
        <RecordCard href={href(i)} label={`${i.type}, ${i.ref}`}>
            <span className="flex items-center justify-between gap-3">
                <StatusBadge status={i.status} styles={INCIDENT_STATUS} />
                <span className="text-foreground text-sm font-semibold">
                    {i.ref}
                </span>
            </span>
            <span className="flex flex-col gap-2">
                <span className="flex items-center justify-between gap-3">
                    <span className="text-foreground truncate text-lg font-bold">
                        {i.type}
                    </span>
                    <Badge tone={severity.tone} className="shrink-0">
                        {`${severity.label} Severity`}
                    </Badge>
                </span>
                <span className="text-subtle-foreground text-sm">
                    {`${i.patient.name} · ${i.visitRef}`}
                </span>
            </span>
            <span className="flex flex-col gap-3">
                <CardRow label="Date:">
                    {`${formatDate(i.raisedAt)} · ${formatTime(i.raisedAt)}`}
                </CardRow>
                <CardRow label="Reported by:">
                    <span className="flex items-center gap-2">
                        <Avatar
                            name={i.raisedBy.name}
                            src={i.raisedBy.avatarUrl}
                            size="xs"
                            decorative
                        />
                        {i.raisedBy.name}
                    </span>
                </CardRow>
            </span>
        </RecordCard>
    );
}
