"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { WalletIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    FiltersPopover,
    tableFilter,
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
import {
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import {
    ExportButton,
    PersonCell,
} from "@/features/finance/components/FinanceBits";
import {
    day,
    money,
    period,
    takenOff,
} from "@/features/finance/components/FinanceKit";
import { EARNING_STATUS } from "@/features/finance/components/financeStatus";
import { EXPORT_MAX_ROWS, LIST_SIZE } from "@/features/finance/rules";
import type { EarningRow, EarningStatus } from "@/features/finance/types";
import { downloadBlob } from "@/lib/csv";
import { formatDuration, formatNumber } from "@/lib/format";
import { notify } from "@/lib/notify";

const TABS: readonly ClinicalTab<EarningStatus>[] = [
    { value: "all", label: "All" },
    { value: "pending", label: "Pending", status: "PENDING" },
    { value: "settled", label: "Settled", status: "SETTLED" },
    { value: "failed", label: "Failed", status: "FAILED" },
    { value: "disputed", label: "Disputed", status: "DISPUTED" },
];

const FILTERS = { range: tableFilter.isoDateRange() };

const columns: DataTableColumn<EarningRow>[] = [
    {
        id: "carer",
        header: "Carer",
        cell: row => (
            <PersonCell
                name={row.carerName || NOT_RECORDED}
                detail={row.staffTypeName ?? undefined}
            />
        ),
        className: "min-w-52",
    },
    {
        id: "visitRef",
        header: "Visit Reference",
        cell: row => (
            <span className="font-medium">{row.visitRef || NOT_RECORDED}</span>
        ),
        secondary: row => day(row.earnedAt),
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "payable",
        header: "Payable Time",
        cell: row =>
            `${formatDuration(row.payableMinutes)}${row.capped ? " · Capped" : ""}`,
        className: "whitespace-nowrap",
    },
    {
        id: "gross",
        header: "Gross Earnings",
        cell: row => money(row.gross),
        className: "whitespace-nowrap",
    },
    {
        id: "deductions",
        header: "Deductions",
        cell: row =>
            row.deductions.length === 0 ? (
                "None"
            ) : (
                <ul className="flex flex-col">
                    {row.deductions.map(({ name, amount }) => (
                        <li key={name} className="flex gap-2 whitespace-nowrap">
                            <span>{name}</span>
                            <span>{takenOff(amount)}</span>
                        </li>
                    ))}
                </ul>
            ),
        className: "min-w-48",
    },
    {
        id: "net",
        header: "Net Earnings",
        cell: row => money(row.net),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: row => <StateBadge styles={EARNING_STATUS} value={row.status} />,
    },
];

/**
 * Earnings Settlements Ledger (spec 0010): the figures, then what every visit
 * pays, by status.
 */
export function SettlementsScreen() {
    return (
        <ListBoundary label="earnings settlements">
            <Settlements />
        </ListBoundary>
    );
}

function Settlements() {
    const params = useTableParams({
        prefix: "settlements",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const range = params.filters.range;
    const filters = {
        ...listParams(TABS, params, search.search, LIST_SIZE),
        ...range,
    };
    const summary = useQuery(financeQueries.settlementSummary(range ?? {}));
    const list = useQuery(financeQueries.settlements(filters));
    const exporting = useMutation(financeMutations.exportSettlements());

    const when = range ? period(range.from, range.to) : "This month so far"; // The API's own range when none is sent.
    const total = list.data?.totalItems ?? 0;
    const exportAll = () => {
        // The same rows, but all of them.
        const everything = { ...filters, page: undefined, size: undefined };
        exporting.mutate(everything, {
            onSuccess: file => {
                downloadBlob("earnings-settlements.csv", file);
                if (total > EXPORT_MAX_ROWS)
                    notify.warning(
                        `Only the first ${formatNumber(EXPORT_MAX_ROWS)} visits were exported`,
                        "Choose fewer dates to export the rest.",
                    );
                else
                    notify.success(
                        "Earnings settlements exported",
                        "Check your downloads folder for the CSV file.",
                    );
            },
        });
    };

    return (
        <>
            <PageHeader
                title="Earnings Settlements Ledger"
                description="Review carer earnings, reconcile wallet credits, and dispute settlements."
                actions={
                    <ExportButton
                        onExport={exportAll}
                        loading={exporting.isPending}
                    />
                }
            />
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="earnings figures"
                query={summary}
                figures={[
                    {
                        label: "Gross earnings",
                        format: "money",
                        value: s => s.grossEarnings,
                        hint: when,
                    },
                    {
                        label: "Total deductions",
                        format: "money",
                        value: s => s.totalDeductions,
                        hint: when,
                    },
                    {
                        label: "Net credited",
                        format: "money",
                        value: s => s.netCredited,
                        hint: when,
                    },
                    {
                        label: "Payouts on hold",
                        format: "money",
                        value: s => s.onHold,
                        hint: "Paused until resolved",
                    },
                ]}
            />
            <ClinicalList
                label="Earnings settlements"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search settlements"
                tabs={TABS}
                pageSize={LIST_SIZE}
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter earnings settlements"
                    >
                        {formik => (
                            <DateRangeField
                                label="Visit date"
                                field={formik.getFieldProps("range")}
                                meta={formik.getFieldMeta("range")}
                                helpers={formik.getFieldHelpers("range")}
                            />
                        )}
                    </FiltersPopover>
                }
                columns={columns}
                getRowId={row => row.visitId ?? row.visitRef ?? ""}
                getRowHref={row =>
                    `/finance/settlements/${encodeURIComponent(row.visitId ?? "")}`
                }
                empty={{
                    icon: WalletIcon,
                    title: "No earnings settlement yet",
                    text: "No earnings settlements have been recorded yet. Completed visit earnings will appear here once they are automatically calculated and processed.",
                }}
            />
        </>
    );
}
