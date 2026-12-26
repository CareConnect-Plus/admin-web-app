"use client";

import * as React from "react";
import { LandmarkIcon, PlayIcon, PlusIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    ExportButton,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { RunCollectionDialog } from "@/features/finance/components/direct-debit/RunCollectionDialog";
import {
    COLLECTION_STATUS,
    MANDATE_STATUS,
} from "@/features/finance/components/direct-debit/directDebitStatus";
import { downloadCsv } from "@/features/finance/lib/csv";
import {
    MANDATES_STUB,
    type Mandate,
} from "@/features/finance/stubs/directDebit";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatMoney } from "@/lib/format";
import { notify } from "@/lib/notify";

const TABS: FinanceTab<Mandate>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", match: m => m.status === "ACTIVE" },
    { value: "pending", label: "Pending", match: m => m.status === "PENDING" },
    {
        value: "cancelled",
        label: "Cancelled",
        match: m => m.status === "CANCELLED",
    },
];

const columns: DataTableColumn<Mandate>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: m => <span className="font-medium">{m.patient.name}</span>,
        secondary: m => m.patient.code,
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "mandate",
        header: "Mandate Status",
        cell: m => <StatusBadge status={m.status} styles={MANDATE_STATUS} />,
    },
    {
        id: "registered",
        header: "Mandate Registered",
        cell: m => formatDate(m.registeredAt),
        className: "whitespace-nowrap",
    },
    {
        id: "amount",
        header: "Collection Amount",
        cell: m => formatMoney(m.amount),
        className: "whitespace-nowrap",
    },
    {
        id: "last",
        header: "Last Collection",
        cell: m =>
            m.lastCollectionAt ? formatDate(m.lastCollectionAt) : "Not yet",
        className: "whitespace-nowrap",
    },
    {
        id: "collection",
        header: "Collection Status",
        cell: m => (
            <StatusBadge
                status={m.collectionStatus}
                styles={COLLECTION_STATUS}
            />
        ),
    },
];

const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;

/**
 * Direct Debit Management (spec 0010): mandate totals, the mandates, and the
 * monthly collection run. UI only.
 */
export function DirectDebitScreen() {
    const rows = MANDATES_STUB; // STUB: becomes the mandates query
    const [runOpen, setRunOpen] = React.useState(false);

    const active = rows.filter(m => m.status === "ACTIVE");
    const collected = rows.filter(m => m.collectionStatus === "SUCCESSFUL");
    const failed = rows.filter(m => m.collectionStatus === "FAILED");
    const sum = (list: Mandate[]) => list.reduce((t, m) => t + m.amount, 0);

    const exportCsv = () =>
        downloadCsv(
            "direct-debit-mandates.csv",
            [
                { header: "Mandate", value: m => m.ref },
                { header: "Patient", value: m => m.patient.name },
                { header: "Patient ID", value: m => m.patient.code },
                {
                    header: "Mandate status",
                    value: m => MANDATE_STATUS[m.status].label,
                },
                {
                    header: "Registered",
                    value: m => formatDate(m.registeredAt),
                },
                {
                    header: "Collection amount",
                    value: m => m.amount.toFixed(2),
                },
                {
                    header: "Last collection",
                    value: m =>
                        m.lastCollectionAt
                            ? formatDate(m.lastCollectionAt)
                            : "",
                },
                {
                    header: "Collection status",
                    value: m => COLLECTION_STATUS[m.collectionStatus].label,
                },
            ],
            rows,
        );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Direct Debit Management"
                description="Manage patient direct debit mandates, collection runs, and failed debit follow-ups."
                actions={
                    <Can permission="FINANCE.write">
                        <Button
                            variant="secondary"
                            size="lg"
                            onClick={() =>
                                // STUB: no Figma flow yet for registering a mandate.
                                notify.info(
                                    "Coming soon",
                                    "Registering a mandate will be available once the bank integration is ready.",
                                )
                            }
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Register Mandate
                        </Button>
                        <Button size="lg" onClick={() => setRunOpen(true)}>
                            <PlayIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Run Collection
                        </Button>
                    </Can>
                }
            />

            <MetricGroup>
                <MetricCard
                    label="Active Mandates"
                    value={active.length}
                    hint="Eligible for scheduled runs"
                />
                <MetricCard
                    label="Collected"
                    format="money"
                    value={sum(collected)}
                    hint={`Across ${plural(collected.length, "successful debit", "successful debits")}`}
                />
                <MetricCard
                    label="Failed Collections"
                    format="money"
                    value={sum(failed)}
                    hint={`${plural(failed.length, "failed debit", "failed debits")} needing action`}
                />
            </MetricGroup>

            <FinanceTable
                label="Direct debit mandates"
                prefix="mandates"
                tabs={TABS}
                columns={columns}
                rows={rows}
                getRowId={m => m.ref}
                getRowHref={m =>
                    `/finance/direct-debit/${encodeURIComponent(m.ref)}`
                }
                getRowLabel={m => `${m.patient.name}, ${m.ref}`}
                getDate={m => m.registeredAt}
                dateLabel="Mandate registered"
                toolbar={
                    <ExportButton onExport={exportCsv} variant="secondary" />
                }
                empty={{
                    icon: LandmarkIcon,
                    title: "No direct debit mandates yet",
                    text: "Mandates appear here once patients authorise a direct debit from their bank.",
                }}
            />

            <RunCollectionDialog
                open={runOpen}
                onOpenChange={setRunOpen}
                mandates={active}
                onConfirm={async () => {
                    // STUB: becomes the run collection mutation.
                    await new Promise(resolve => setTimeout(resolve, 600));
                    notify.success(
                        "Collection run started",
                        `${plural(active.length, "mandate", "mandates")} will be debited ${formatMoney(sum(active))} in total.`,
                    );
                }}
            />
        </div>
    );
}
