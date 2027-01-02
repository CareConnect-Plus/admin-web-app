"use client";

import { useQuery } from "@tanstack/react-query";
import { LandmarkIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import {
    NOT_RECORDED,
    StateBadge,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { financeQueries } from "@/features/finance/api/financeQueries";
import { RegisterMandate } from "@/features/finance/components/direct-debit/RegisterMandate";
import { RunCollection } from "@/features/finance/components/direct-debit/RunCollection";
import {
    ExportPageButton,
    RunBlock,
    day,
    money,
} from "@/features/finance/components/FinanceKit";
import {
    COLLECTION_STATUS,
    FREQUENCY,
    MANDATE_STATUS,
} from "@/features/finance/components/financeStatus";
import { useRun } from "@/features/finance/hooks/useRun";
import { LIST_SIZE } from "@/features/finance/rules";
import type { MandateRow, MandateStatus } from "@/features/finance/types";
import { styleOf, wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import type { CsvColumn } from "@/lib/csv";
import { toIsoDate } from "@/lib/format";

const TABS: readonly ClinicalTab<MandateStatus>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "pending", label: "Pending", status: "PENDING" },
    { value: "cancelled", label: "Cancelled", status: "CANCELLED" },
];

const columns: DataTableColumn<MandateRow>[] = [
    {
        id: "patient",
        header: "Patient",
        cell: m => (
            <span className="font-medium">{m.patientName || NOT_RECORDED}</span>
        ),
        secondary: m => m.reference,
        rowLink: true,
        className: "min-w-44",
    },
    {
        id: "mandate",
        header: "Mandate Status",
        cell: m => <StateBadge styles={MANDATE_STATUS} value={m.status} />,
    },
    {
        id: "registered",
        header: "Mandate Registered",
        cell: m => day(m.createdAt),
        className: "whitespace-nowrap",
    },
    {
        id: "amount",
        header: "Collection Amount",
        cell: m => money(m.amount),
        className: "whitespace-nowrap",
    },
    {
        id: "last",
        header: "Last Collection",
        cell: m => (m.lastCollectionOn ? day(m.lastCollectionOn) : "Not yet"),
        className: "whitespace-nowrap",
    },
    {
        id: "collection",
        header: "Collection Status",
        cell: m =>
            m.lastCollectionStatus ? (
                <StateBadge
                    styles={COLLECTION_STATUS}
                    value={m.lastCollectionStatus}
                />
            ) : (
                "No collections yet"
            ),
    },
];

const csvColumns: CsvColumn<MandateRow>[] = [
    { header: "Mandate", value: m => m.reference },
    { header: "Patient", value: m => m.patientName },
    {
        header: "Mandate status",
        value: m => styleOf(MANDATE_STATUS, m.status).label,
    },
    { header: "Registered", value: m => toIsoDate(m.createdAt) },
    { header: "Amount (NGN)", value: m => m.amount?.toFixed(2) },
    { header: "Frequency", value: m => wordOf(FREQUENCY, m.frequency) },
    { header: "Next debit", value: m => m.nextDebitOn },
    { header: "Last collection", value: m => m.lastCollectionOn },
    {
        header: "Collection status",
        value: m =>
            m.lastCollectionStatus &&
            styleOf(COLLECTION_STATUS, m.lastCollectionStatus).label,
    },
];

/**
 * Direct Debit Management (spec 0010): the figures, every mandate, and the
 * collection run that opens one collection for each mandate that is due.
 */
export function DirectDebitScreen() {
    return (
        <ListBoundary label="direct debit mandates">
            <Mandates />
        </ListBoundary>
    );
}

function Mandates() {
    const params = useTableParams({
        prefix: "mandates",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: {},
    });
    const search = useTableSearch(params);
    const summary = useQuery(financeQueries.mandateSummary());
    const list = useQuery(
        financeQueries.mandates(
            listParams(TABS, params, search.search, LIST_SIZE),
        ),
    );
    const run = useRun("collection");

    return (
        <>
            <PageHeader
                title="Direct Debit Management"
                description="Manage patient direct debit mandates, collection runs, and failed debit follow-ups."
                actions={
                    <Can permission="FINANCE.write">
                        <RegisterMandate />
                        <RunCollection run={run} />
                    </Can>
                }
            />
            <RefreshNotice queries={[summary, list]} />
            <Can permission="FINANCE.write">
                <RunBlock
                    run={run}
                    title="The last collection run may have gone through"
                    tick="I checked the list and want to run it again"
                >
                    No answer came back. Look for new collections in the list
                    below before you run it again.
                </RunBlock>
            </Can>
            <ClinicalFigures
                label="direct debit figures"
                query={summary}
                figures={[
                    {
                        label: "Active Mandates",
                        value: s => s.activeMandates,
                        hint: "Eligible for scheduled runs",
                    },
                    {
                        label: "Collected",
                        format: "money",
                        value: s => s.collected,
                        hint: "This month so far",
                    },
                    {
                        label: "Failed Collections",
                        format: "money",
                        value: s => s.failed,
                        hint: "This month so far",
                    },
                ]}
            />
            <ClinicalList
                label="Direct debit mandates"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search mandates"
                tabs={TABS}
                pageSize={LIST_SIZE}
                filters={
                    <ExportPageButton
                        filename="direct-debit-mandates.csv"
                        columns={csvColumns}
                        rows={list.data?.items ?? []}
                    />
                }
                columns={columns}
                getRowId={row => row.id}
                getRowHref={row =>
                    `/finance/direct-debit/${encodeURIComponent(row.id)}`
                }
                empty={{
                    icon: LandmarkIcon,
                    title: "No direct debit mandates yet",
                    text: "Register a mandate once a patient agrees to pay by direct debit. It will appear here.",
                }}
            />
        </>
    );
}
