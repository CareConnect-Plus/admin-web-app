"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { FileTextIcon, PlusIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    FiltersPopover,
    tableFilter,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { buttonVariants } from "@/components/ui/button";
import {
    NOT_RECORDED,
    StateBadge,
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
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { financeQueries } from "@/features/finance/api/financeQueries";
import { day, money, period } from "@/features/finance/components/FinanceKit";
import { INVOICE_STATUS } from "@/features/finance/components/financeStatus";
import { LIST_SIZE } from "@/features/finance/rules";
import type { InvoiceRow, InvoiceStatus } from "@/features/finance/types";
import { Can } from "@/features/permissions/components/Can";

const TABS: readonly ClinicalTab<InvoiceStatus>[] = [
    { value: "all", label: "All" },
    { value: "sent", label: "Sent", status: "SENT" },
    { value: "overdue", label: "Overdue", status: "OVERDUE" },
    { value: "draft", label: "Draft", status: "DRAFT" },
];

const FILTERS = { range: tableFilter.isoDateRange() };

const columns: DataTableColumn<InvoiceRow>[] = [
    {
        id: "number",
        header: "Invoice",
        cell: i => <span className="font-medium">{i.reference}</span>,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "patient",
        header: "Name",
        cell: i => i.patientName || NOT_RECORDED,
        className: "min-w-44",
    },
    {
        id: "period",
        header: "Billing Period",
        cell: i => period(i.periodStart, i.periodEnd),
        className: "whitespace-nowrap",
    },
    {
        id: "total",
        header: "Invoice Total",
        cell: i => money(i.total),
        className: "whitespace-nowrap",
    },
    {
        id: "due",
        header: "Payment Due",
        cell: i => day(i.dueDate),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: i => <StateBadge styles={INVOICE_STATUS} value={i.status} />,
    },
];

/** Invoices (spec 0010): the figures, then every invoice by status. */
export function InvoicesScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Invoices"
                description="Generate patient invoices, send them to family contacts, and track payment."
                actions={
                    <Can permission="FINANCE.write">
                        <Link
                            href="/finance/invoices/new"
                            className={buttonVariants({ size: "lg" })}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Create Invoice
                        </Link>
                    </Can>
                }
            />
            <ListBoundary label="invoices">
                <Invoices />
            </ListBoundary>
        </div>
    );
}

function Invoices() {
    const params = useTableParams({
        prefix: "invoices",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const summary = useQuery(financeQueries.invoiceSummary());
    const list = useQuery(
        financeQueries.invoices({
            ...listParams(TABS, params, search.search, LIST_SIZE),
            ...params.filters.range,
        }),
    );

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="invoice figures"
                query={summary}
                figures={[
                    {
                        label: "Outstanding",
                        format: "money",
                        value: s => s.outstanding,
                        hint: "Sent and not yet paid",
                    },
                    {
                        label: "Overdue",
                        format: "money",
                        value: s => s.overdue,
                        hint: s =>
                            `${plural(s.overdueCount, "invoice", "invoices")} past due date`,
                    },
                    {
                        label: "Paid",
                        format: "money",
                        value: s => s.paid,
                        hint: s =>
                            `${plural(s.paidCount, "invoice", "invoices")} paid`,
                    },
                ]}
            />
            <ClinicalList
                label="Invoices"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search invoices"
                tabs={TABS}
                pageSize={LIST_SIZE}
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter invoices"
                    >
                        {formik => (
                            <DateRangeField
                                label="Invoice date"
                                field={formik.getFieldProps("range")}
                                meta={formik.getFieldMeta("range")}
                                helpers={formik.getFieldHelpers("range")}
                            />
                        )}
                    </FiltersPopover>
                }
                columns={columns}
                getRowId={row => row.id}
                getRowHref={row =>
                    `/finance/invoices/${encodeURIComponent(row.id)}`
                }
                empty={{
                    icon: FileTextIcon,
                    title: "No invoices yet",
                    text: "Invoices you generate for patients will appear here, with their payment status.",
                }}
            />
        </>
    );
}
