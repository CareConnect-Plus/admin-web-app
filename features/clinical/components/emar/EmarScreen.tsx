"use client";

import Link from "next/link";
import { ArrowRightIcon, HeartPulseIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    comingSoon,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import {
    BARCODE_LABEL,
    EMAR_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import {
    EMAR_STUB,
    awaitsAcknowledgement,
    type EmarEntry,
} from "@/features/clinical/stubs/emar";
import {
    NotYet,
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatTime } from "@/lib/format";

const TABS: FinanceTab<EmarEntry>[] = [
    { value: "all", label: "All" },
    {
        value: "administered",
        label: "Administered",
        match: e => e.status === "ADMINISTERED",
    },
    { value: "missed", label: "Missed", match: e => e.status === "MISSED" },
    { value: "pending", label: "Pending", match: e => e.status === "PENDING" },
];

export const emarHref = (e: EmarEntry) =>
    `/clinical/emar/${encodeURIComponent(e.id)}`;

const columns: DataTableColumn<EmarEntry>[] = [
    {
        id: "patient",
        header: "Patient Name",
        cell: e => <span className="font-medium">{e.patient.name}</span>,
        secondary: e => e.patient.code,
        rowLink: true,
        className: "min-w-40",
    },
    {
        id: "medication",
        header: "Medication Name",
        cell: e => e.medication,
        className: "whitespace-nowrap",
    },
    {
        id: "visit",
        header: "Visit ID",
        cell: e => e.visitRef,
        secondary: e => formatDate(e.visitDate),
        className: "whitespace-nowrap",
    },
    {
        id: "barcode",
        header: "Barcode Scan",
        cell: e =>
            e.barcode === "NONE" ? (
                <NotYet label="No scan recorded" />
            ) : (
                BARCODE_LABEL[e.barcode]
            ),
        className: "whitespace-nowrap",
    },
    {
        id: "time",
        header: "Timestamp",
        cell: e =>
            e.administeredAt ? (
                formatTime(e.administeredAt)
            ) : (
                <NotYet label="Not administered" />
            ),
    },
    {
        id: "carer",
        header: "Carer",
        cell: e =>
            e.carer ? (
                <PersonCell name={e.carer.name} avatarUrl={e.carer.avatarUrl} />
            ) : (
                <NotYet label="No carer recorded" />
            ),
    },
    {
        id: "status",
        header: "Status",
        cell: e => <StatusBadge status={e.status} styles={EMAR_STATUS} />,
    },
];

/**
 * eMAR / Medication (spec 0011): dose totals, any interaction awaiting a
 * clinician, and every scheduled dose. UI only.
 */
export function EmarScreen() {
    const rows = EMAR_STUB; // STUB: becomes the eMAR query
    const count = (status: EmarEntry["status"]) =>
        rows.filter(e => e.status === status).length;
    const awaiting = rows.filter(awaitsAcknowledgement);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="eMAR / Medication"
                description="Review medication administration, missed doses and interaction flags across all patients."
                actions={
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        <Button
                            size="lg"
                            onClick={() => comingSoon("Threshold settings")}
                        >
                            Threshold settings
                            <ArrowRightIcon
                                data-icon="inline-end"
                                aria-hidden="true"
                            />
                        </Button>
                    </Can>
                }
            />

            {awaiting.length > 0 && (
                <Alert
                    tone="danger"
                    title={`${plural(awaiting.length, "interaction", "interactions")} awaiting clinician acknowledgement`}
                    action={
                        <Link
                            href={emarHref(awaiting[0])}
                            className={buttonVariants({
                                variant: "link",
                                className: "text-danger h-auto p-0",
                            })}
                        >
                            Review interaction
                            <ArrowRightIcon
                                data-icon="inline-end"
                                aria-hidden="true"
                            />
                        </Link>
                    }
                >
                    The carer cannot complete the flagged eMAR entry. Other
                    visit activities may continue.
                </Alert>
            )}

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Scheduled doses"
                    value={rows.length}
                    hint="Today"
                />
                <MetricCard
                    label="Administered"
                    value={count("ADMINISTERED")}
                    hint="Recorded doses"
                />
                <MetricCard
                    label="Missed doses"
                    value={count("MISSED")}
                    hint="Today"
                />
                <MetricCard
                    label="Pending interaction flags"
                    value={awaiting.length}
                    hint="Awaiting acknowledgement"
                />
            </MetricGroup>

            <FinanceTable
                label="Medication doses"
                prefix="emar"
                tabs={TABS}
                columns={columns}
                rows={rows}
                pageSize={6}
                getRowId={e => e.id}
                getRowHref={emarHref}
                getRowLabel={e => `${e.patient.name}, ${e.medication}`}
                getDate={e => e.scheduledAt}
                dateLabel="Scheduled date"
                empty={{
                    icon: HeartPulseIcon,
                    title: "No eMAR/Medication interaction yet",
                    text: "No medication interactions have been flagged yet. Any detected interactions will appear here for clinical review and follow-up.",
                }}
            />
        </div>
    );
}
