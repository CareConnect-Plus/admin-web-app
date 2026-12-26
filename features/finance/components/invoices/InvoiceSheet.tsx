"use client";

import * as React from "react";

import { DetailGrid } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import { InvoiceItemsTable } from "@/features/finance/components/invoices/InvoiceItemsTable";
import type { Invoice } from "@/features/finance/stubs/invoices";
import { formatDate } from "@/lib/format";

/** A draft as the sheet shows it; the number may still be provisional. */
export type InvoiceDraft = Pick<
    Invoice,
    | "number"
    | "patient"
    | "recipient"
    | "periodStart"
    | "periodEnd"
    | "dueDate"
    | "issuedAt"
    | "items"
    | "generatedBy"
>;

/**
 * The "INVOICE" sheet: who bills whom, the dates, the services and the amount
 * due, with Save as Draft and Send Invoice. Used to review a draft before it
 * goes out, from Invoices and from Direct debit's "Convert to manual invoice".
 */
export function InvoiceSheet({
    open,
    onOpenChange,
    invoice,
    onSaveDraft,
    onSend,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    invoice: InvoiceDraft | null;
    /** Resolve to close the sheet. */
    onSaveDraft: () => Promise<void>;
    onSend: () => Promise<void>;
}) {
    const [pending, setPending] = React.useState<"draft" | "send" | null>(null);

    const run = async (kind: "draft" | "send", action: () => Promise<void>) => {
        if (pending) return;
        setPending(kind);
        try {
            await action();
            onOpenChange(false);
        } finally {
            setPending(null);
        }
    };

    const billedTo =
        invoice?.recipient === "PATIENT"
            ? { name: invoice.patient.name, email: invoice.patient.email }
            : invoice?.patient.familyContact;

    return (
        <SideSheet
            open={open}
            onOpenChange={next => {
                if (!pending) onOpenChange(next);
            }}
            title="INVOICE"
            description={invoice ? `Invoice No: ${invoice.number}` : undefined}
            footer={
                <div className="grid w-full grid-cols-2 gap-3">
                    <Button
                        variant="secondary"
                        loading={pending === "draft"}
                        disabled={pending === "send"}
                        onClick={() => run("draft", onSaveDraft)}
                    >
                        Save as Draft
                    </Button>
                    <Button
                        loading={pending === "send"}
                        disabled={pending === "draft"}
                        onClick={() => run("send", onSend)}
                    >
                        Send Invoice
                    </Button>
                </div>
            }
        >
            {invoice && billedTo && (
                <div className="border-border -mx-6 flex flex-col gap-8 border-t px-6 pt-6">
                    <dl className="grid grid-cols-2 gap-x-8 gap-y-6">
                        <Party
                            label="Billed by:"
                            name={invoice.generatedBy.name}
                            email={invoice.generatedBy.email}
                        />
                        <Party
                            label="Billed to:"
                            name={billedTo.name}
                            email={billedTo.email}
                        />
                    </dl>
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Billing period start date:",
                                value: formatDate(invoice.periodStart),
                            },
                            {
                                label: "Billing period end date:",
                                value: formatDate(invoice.periodEnd),
                            },
                            {
                                label: "Date issued:",
                                value: formatDate(invoice.issuedAt),
                            },
                            {
                                label: "Due date:",
                                value: formatDate(invoice.dueDate),
                            },
                        ]}
                    />
                    <section
                        aria-labelledby="invoice-sheet-items"
                        className="flex flex-col gap-3"
                    >
                        <h3
                            id="invoice-sheet-items"
                            className="text-foreground text-lg font-semibold"
                        >
                            Invoice items/Services
                        </h3>
                        <InvoiceItemsTable items={invoice.items} />
                    </section>
                </div>
            )}
        </SideSheet>
    );
}

function Party({
    label,
    name,
    email,
}: {
    label: string;
    name: string;
    email: string;
}) {
    return (
        <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground text-xs font-medium">
                {label}
            </dt>
            <dd className="text-foreground text-sm font-medium">{name}</dd>
            <dd className="text-muted-foreground text-sm">{email}</dd>
        </div>
    );
}
