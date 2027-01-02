"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PercentIcon, PlusIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { buttonVariants } from "@/components/ui/button";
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
import { RecordsOnlyNotice } from "@/features/finance/components/deductions/RecordsOnlyNotice";
import { PersonCell } from "@/features/finance/components/FinanceBits";
import { day } from "@/features/finance/components/FinanceKit";
import { DEDUCTION_STATUS } from "@/features/finance/components/financeStatus";
import { entriesText } from "@/features/finance/lib/deductions";
import { LIST_SIZE } from "@/features/finance/rules";
import type { DeductionSet, DeductionStatus } from "@/features/finance/types";
import { Can } from "@/features/permissions/components/Can";

const TABS: readonly ClinicalTab<DeductionStatus>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "scheduled", label: "Scheduled", status: "SCHEDULED" },
    { value: "archived", label: "Archived", status: "ARCHIVED" },
];

const columns: DataTableColumn<DeductionSet>[] = [
    {
        id: "staffType",
        header: "Staff Type",
        cell: d => (
            <span className="font-medium">
                {d.staffTypeName || NOT_RECORDED}
            </span>
        ),
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "rules",
        header: "Deductions",
        cell: d => entriesText(d.entries),
        className: "min-w-56",
    },
    {
        id: "modifiedBy",
        header: "Last Modified By",
        cell: d => <PersonCell name={d.modifiedByName || NOT_RECORDED} />,
    },
    {
        id: "effective",
        header: "Effective Date",
        cell: d => day(d.effectiveDate),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: d => <StateBadge styles={DEDUCTION_STATUS} value={d.status} />,
    },
];

/** Deductions Management (spec 0010): the sets kept for each staff type. */
export function DeductionsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Deductions Management"
                description="Keep a record of the deductions agreed for each staff type."
                actions={
                    <Can permission="FINANCE.write">
                        <Link
                            href="/finance/deductions/new"
                            className={buttonVariants({ size: "lg" })}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Add Deductions
                        </Link>
                    </Can>
                }
            />
            <RecordsOnlyNotice />
            <ListBoundary label="deductions">
                <Deductions />
            </ListBoundary>
        </div>
    );
}

function Deductions() {
    const params = useTableParams({
        prefix: "deductions",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: {},
    });
    const search = useTableSearch(params);
    const summary = useQuery(financeQueries.deductionSummary());
    const list = useQuery(
        financeQueries.deductions(
            listParams(TABS, params, search.search, LIST_SIZE),
        ),
    );
    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="deduction figures"
                query={summary}
                figures={[
                    {
                        label: "Total Staff Types",
                        value: s => s.staffTypesCovered,
                    },
                    { label: "Active Deductions", value: s => s.active },
                    { label: "Scheduled", value: s => s.scheduled },
                ]}
            />
            <ClinicalList
                label="Deductions"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search deductions"
                tabs={TABS}
                pageSize={LIST_SIZE}
                columns={columns}
                getRowId={row => row.id}
                getRowHref={row =>
                    `/finance/deductions/${encodeURIComponent(row.id)}`
                }
                empty={{
                    icon: PercentIcon,
                    title: "No deductions yet",
                    text: "Add the deductions agreed for a staff type to keep them on record.",
                }}
            />
        </>
    );
}
