"use client";

import Link from "next/link";
import { FileTextIcon, PlusIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { buttonVariants } from "@/components/ui/button";
import {
    StatusBadge,
    formatPeriod,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { INVOICE_STATUS } from "@/features/finance/components/invoices/invoiceStatus";
import {
    INVOICES_STUB,
    invoiceTotal,
    type Invoice,
} from "@/features/finance/stubs/invoices";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatMoney } from "@/lib/format";

const TABS: FinanceTab<Invoice>[] = [
    { value: "all", label: "All" },
    { value: "sent", label: "Sent", match: i => i.status === "SENT" },
    { value: "overdue", label: "Overdue", match: i => i.status === "OVERDUE" },
    { value: "draft", label: "Draft", match: i => i.status === "DRAFT" },
];

const columns: DataTableColumn<Invoice>[] = [
    {
        id: "number",
        header: "Invoice",
        cell: i => <span className="font-medium">{i.number}</span>,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "patient",
        header: "Name",
        cell: i => i.patient.name,
        secondary: i => i.patient.code,
        className: "min-w-44",
    },
    {
        id: "period",
        header: "Billing Period",
        cell: i => formatPeriod(i.periodStart, i.periodEnd),
        className: "whitespace-nowrap",
    },
    {
        id: "total",
        header: "Invoice Total",
        cell: i => formatMoney(invoiceTotal(i.items)),
        className: "whitespace-nowrap",
    },
    {
        id: "due",
        header: "Payment Due",
        cell: i => formatDate(i.dueDate),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: i => <StatusBadge status={i.status} styles={INVOICE_STATUS} />,
    },
];

const total = (rows: Invoice[]) =>
    rows.reduce((sum, invoice) => sum + invoiceTotal(invoice.items), 0);

/** Invoices (spec 0010): totals, then every invoice by status. UI only. */
export function InvoicesScreen() {
    const rows = INVOICES_STUB; // STUB: becomes the invoices query

    const billed = rows.filter(
        i => i.status === "SENT" || i.status === "OVERDUE",
    );
    const overdue = rows.filter(i => i.status === "OVERDUE");
    const paid = rows.filter(i => i.status === "PAID");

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

            <MetricGroup>
                <MetricCard
                    label="Gross earnings"
                    format="money"
                    value={total(billed)}
                    hint="Sent and overdue invoices"
                />
                <MetricCard
                    label="Overdue"
                    format="money"
                    value={total(overdue)}
                    hint="Invoices past due date"
                />
                <MetricCard
                    label="Paid"
                    format="money"
                    value={total(paid)}
                    hint="Invoices paid"
                />
            </MetricGroup>

            <FinanceTable
                label="Invoices"
                prefix="invoices"
                tabs={TABS}
                columns={columns}
                rows={rows}
                getRowId={i => i.number}
                getRowHref={i =>
                    `/finance/invoices/${encodeURIComponent(i.number)}`
                }
                getRowLabel={i => `${i.number}, ${i.patient.name}`}
                getDate={i => i.dueDate}
                dateLabel="Payment due"
                empty={{
                    icon: FileTextIcon,
                    title: "No invoices yet",
                    text: "Invoices you generate for patients will appear here, with their payment status.",
                }}
            />
        </div>
    );
}
