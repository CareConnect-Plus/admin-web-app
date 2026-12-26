"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { SendIcon, WalletIcon } from "lucide-react";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    StatusBadge,
    formatPeriod,
} from "@/features/finance/components/FinanceBits";
import { InvoiceItemsTable } from "@/features/finance/components/invoices/InvoiceItemsTable";
import { InvoiceSheet } from "@/features/finance/components/invoices/InvoiceSheet";
import { INVOICE_STATUS } from "@/features/finance/components/invoices/invoiceStatus";
import {
    findInvoice,
    type Invoice,
    type InvoiceActivity,
} from "@/features/finance/stubs/invoices";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Invoices", href: "/finance/invoices" },
    { label: "Invoice detail" },
];

/**
 * One invoice (spec 0010): billed services, invoice details and the activity
 * log. A draft can be reviewed and sent from the invoice sheet. UI only.
 */
export function InvoiceDetailScreen({ number }: { number: string }) {
    const initial = findInvoice(number); // STUB: becomes the invoice query
    if (!initial) notFound();
    return <InvoiceDetail initial={initial} />;
}

function InvoiceDetail({ initial }: { initial: Invoice }) {
    // STUB: the server's record after sending, kept locally.
    const [invoice, setInvoice] = React.useState(initial);
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const contact =
        invoice.recipient === "PATIENT"
            ? { name: invoice.patient.name, email: invoice.patient.email }
            : invoice.patient.familyContact;

    const send = async () => {
        // STUB: becomes the send invoice mutation.
        await new Promise(resolve => setTimeout(resolve, 500));
        const entry: InvoiceActivity = {
            at: new Date().toISOString(),
            actor: invoice.generatedBy.name,
            event: "Invoice sent",
            details: `Invoice sent to ${contact.name}`,
        };
        setInvoice(current => ({
            ...current,
            status: "SENT",
            activity: [entry, ...current.activity],
        }));
        notify.success(
            "Invoice sent",
            `${invoice.number} was sent to ${contact.email}.`,
        );
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={invoice.number}
                titleAddon={
                    <StatusBadge
                        status={invoice.status}
                        styles={INVOICE_STATUS}
                    />
                }
                description={`${invoice.patient.name} · ${invoice.patient.code} · ${invoice.patient.email}`}
                breadcrumb={BREADCRUMB}
                actions={
                    invoice.status === "DRAFT" ? (
                        <Can permission="FINANCE.write">
                            <Button
                                size="lg"
                                onClick={() => setSheetOpen(true)}
                            >
                                <SendIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Review & Send
                            </Button>
                        </Can>
                    ) : undefined
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <SectionCard title="Billed services">
                    <DetailGrid
                        columns={1}
                        items={[
                            {
                                label: "Billing period",
                                value: formatPeriod(
                                    invoice.periodStart,
                                    invoice.periodEnd,
                                ),
                            },
                        ]}
                    />
                    <InvoiceItemsTable
                        items={invoice.items}
                        label="Billed services"
                    />
                </SectionCard>

                <SectionCard title="Invoice details">
                    <DetailGrid
                        columns={1}
                        items={[
                            {
                                label: "Billing period",
                                value: formatPeriod(
                                    invoice.periodStart,
                                    invoice.periodEnd,
                                ),
                            },
                            {
                                label: "Payment due",
                                value: formatDate(invoice.dueDate),
                            },
                            {
                                label:
                                    invoice.recipient === "PATIENT"
                                        ? "Patient email"
                                        : "Family contact email",
                                value: contact.email,
                            },
                        ]}
                    />
                    <hr className="border-border" />
                    <DetailGrid
                        columns={1}
                        items={[
                            {
                                label: "Generated by",
                                value: `${invoice.generatedBy.name} · ${invoice.generatedBy.role}`,
                            },
                            {
                                label: "Generated at",
                                value: formatDateTime(invoice.generatedAt),
                            },
                        ]}
                    />
                </SectionCard>
            </div>

            <SectionCard title="Invoice activity">
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <caption className="sr-only">Invoice activity</caption>
                        <thead>
                            <tr className="text-muted-foreground border-border border-b text-xs">
                                <th
                                    scope="col"
                                    className="py-3 pr-4 font-medium"
                                >
                                    Date and Time
                                </th>
                                <th
                                    scope="col"
                                    className="py-3 pr-4 font-medium"
                                >
                                    Actor
                                </th>
                                <th
                                    scope="col"
                                    className="py-3 pr-4 font-medium"
                                >
                                    Event
                                </th>
                                <th scope="col" className="py-3 font-medium">
                                    Details
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {invoice.activity.map(entry => (
                                <tr
                                    key={`${entry.event}-${entry.at}`}
                                    className="border-border text-foreground border-b last:border-b-0"
                                >
                                    <td className="py-5 pr-4 whitespace-nowrap">
                                        {formatDateTime(entry.at)}
                                    </td>
                                    <td className="py-5 pr-4">{entry.actor}</td>
                                    <td className="py-5 pr-4">{entry.event}</td>
                                    <td className="py-5">{entry.details}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </SectionCard>

            <InvoiceSheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                invoice={invoice}
                onSaveDraft={async () => {
                    // STUB: becomes the save draft mutation.
                    await new Promise(resolve => setTimeout(resolve, 400));
                    notify.success(
                        "Draft saved",
                        `${invoice.number} is saved as a draft.`,
                    );
                }}
                onSend={send}
            />
        </div>
    );
}
