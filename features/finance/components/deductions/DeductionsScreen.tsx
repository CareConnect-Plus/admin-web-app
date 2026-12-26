"use client";

import Link from "next/link";
import { PercentIcon, PlusIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { buttonVariants } from "@/components/ui/button";
import {
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { DEDUCTION_STATUS } from "@/features/finance/components/deductions/deductionStatus";
import {
    DEDUCTIONS_STUB,
    describeRules,
    type DeductionSet,
} from "@/features/finance/stubs/deductions";
import { Can } from "@/features/permissions/components/Can";
import { formatDate } from "@/lib/format";

const TABS: FinanceTab<DeductionSet>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", match: d => d.status === "ACTIVE" },
    {
        value: "archived",
        label: "Archived",
        match: d => d.status === "ARCHIVED",
    },
];

const columns: DataTableColumn<DeductionSet>[] = [
    {
        id: "staffType",
        header: "Staff Type",
        cell: d => <span className="font-medium">{d.staffType}</span>,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "rules",
        header: "Deductions",
        cell: d => describeRules(d.rules),
        className: "min-w-56",
    },
    {
        id: "modifiedBy",
        header: "Last Modified By",
        cell: d => (
            <PersonCell
                name={d.lastModifiedBy.name}
                avatarUrl={d.lastModifiedBy.avatarUrl}
            />
        ),
    },
    {
        id: "effective",
        header: "Effective Date",
        cell: d => formatDate(d.effectiveFrom),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: d => <StatusBadge status={d.status} styles={DEDUCTION_STATUS} />,
    },
];

/**
 * Deductions Management (spec 0010): one deduction set per staff type, with
 * totals and the list. UI only.
 */
export function DeductionsScreen() {
    const rows = DEDUCTIONS_STUB; // STUB: becomes the deductions query

    const staffTypes = new Set(rows.map(d => d.staffType)).size;
    const active = rows.filter(d => d.status === "ACTIVE").length;
    const drafts = rows.filter(d => d.status === "DRAFT").length;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Deductions Management"
                description="Manage deductions and revenue splits for each staff type."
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

            <MetricGroup>
                <MetricCard label="Total Staff Types" value={staffTypes} />
                <MetricCard label="Active Deductions" value={active} />
                <MetricCard label="Draft" value={drafts} />
            </MetricGroup>

            <FinanceTable
                label="Deductions"
                prefix="deductions"
                tabs={TABS}
                columns={columns}
                rows={rows}
                getRowId={d => d.id}
                getRowHref={d => `/finance/deductions/${d.id}`}
                getRowLabel={d => `${d.staffType} deductions`}
                getDate={d => d.effectiveFrom}
                dateLabel="Effective date"
                empty={{
                    icon: PercentIcon,
                    title: "No deductions yet",
                    text: "Add deductions to set the fees taken from each staff type’s earnings.",
                }}
            />
        </div>
    );
}
