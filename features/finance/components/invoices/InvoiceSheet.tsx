"use client";

import * as React from "react";

import { DetailGrid } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import { day } from "@/features/finance/components/FinanceKit";
import { InvoiceItemsTable } from "@/features/finance/components/invoices/InvoiceItemsTable";
import type { InvoiceView } from "@/features/finance/lib/invoices";

/**
 * The "INVOICE" sheet: who bills whom, the dates, the services and the amount
 * due. A new invoice can be saved as a draft or sent; a saved draft only sent.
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
    invoice: InvoiceView | null;
    /** Only for a new invoice. Both stay open when they reject. */
    onSaveDraft?: () => Promise<void>;
    onSend: () => Promise<void>;
}) {
    const [pending, setPending] = React.useState<"draft" | "send" | null>(null);

    const run = async (kind: "draft" | "send", action: () => Promise<void>) => {
        if (pending) return;
        setPending(kind);
        try {
            await action();
            onOpenChange(false);
        } catch {
            // The admin has already been told why.
        }
        setPending(null);
    };

    return (
        <SideSheet
            open={open}
            onOpenChange={next => {
                if (!pending) onOpenChange(next);
            }}
            title="INVOICE"
            description={invoice ? `Invoice No: ${invoice.number}` : undefined}
            footer={
                <div className="grid w-full auto-cols-fr grid-flow-col gap-3">
                    {onSaveDraft && (
                        <Button
                            variant="secondary"
                            loading={pending === "draft"}
                            disabled={pending === "send"}
                            onClick={() => run("draft", onSaveDraft)}
                        >
                            Save as Draft
                        </Button>
                    )}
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
            {invoice && (
                <div className="border-border -mx-6 flex flex-col gap-8 border-t px-6 pt-6">
                    <dl className="grid grid-cols-2 gap-x-8 gap-y-6">
                        <Party label="Billed by:" name={invoice.billedBy} />
                        <Party label="Billed to:" {...invoice.billedTo} />
                    </dl>
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Billing period start date:",
                                value: day(invoice.periodStart),
                            },
                            {
                                label: "Billing period end date:",
                                value: day(invoice.periodEnd),
                            },
                            {
                                label: "Date issued:",
                                value: day(invoice.issued),
                            },
                            { label: "Due date:", value: day(invoice.dueDate) },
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
                        <InvoiceItemsTable
                            items={invoice.items}
                            total={invoice.total}
                        />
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
    name: string | null;
    email?: string | null;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground text-xs font-medium">
                {label}
            </dt>
            <dd className="text-foreground text-sm font-medium wrap-break-word">
                {name || NOT_RECORDED}
            </dd>
            {email && (
                <dd className="text-muted-foreground text-sm wrap-break-word">
                    {email}
                </dd>
            )}
        </div>
    );
}
