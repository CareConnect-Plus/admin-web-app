"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { PencilIcon, SendIcon, Trash2Icon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { selectUser } from "@/features/auth/reducer/authSlice";
import {
    NOT_RECORDED,
    StateBadge,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    askAgain,
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import {
    PatientName,
    SimpleTable,
    day,
    financeBreadcrumb,
    period,
} from "@/features/finance/components/FinanceKit";
import { INVOICE_STATUS } from "@/features/finance/components/financeStatus";
import { InvoiceItemsTable } from "@/features/finance/components/invoices/InvoiceItemsTable";
import { InvoiceSheet } from "@/features/finance/components/invoices/InvoiceSheet";
import { useLeaveInvoice } from "@/features/finance/hooks/useLeaveInvoice";
import { act, mustBeSaved } from "@/features/finance/lib/act";
import { sameInvoice, viewOf } from "@/features/finance/lib/invoices";
import type { Activity, InvoiceDetail } from "@/features/finance/types";
import { Can } from "@/features/permissions/components/Can";
import { toApiClientError } from "@/lib/api/errors";
import { humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";
import { newestFirst } from "@/lib/saving";
import { useAppSelector } from "@/redux/hook";

const BREADCRUMB = financeBreadcrumb(
    { label: "Invoices", href: "/finance/invoices" },
    "Invoice detail",
);

/**
 * One invoice (spec 0010): billed services, details and the activity log. A
 * draft can be edited, deleted, or reviewed and sent.
 */
export function InvoiceDetailScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.invoice(id));
    return (
        <RecordPage query={query} label="this invoice">
            {detail => <Invoice detail={detail} />}
        </RecordPage>
    );
}

function Invoice({ detail }: { detail: InvoiceDetail }) {
    const { invoice, history } = detail;
    const dates = period(invoice.periodStart, invoice.periodEnd);
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={invoice.reference}
                titleAddon={
                    <StateBadge
                        styles={INVOICE_STATUS}
                        value={invoice.status}
                    />
                }
                description={invoice.patientName || NOT_RECORDED}
                breadcrumb={BREADCRUMB}
                actions={
                    invoice.status === "DRAFT" && (
                        <Can permission="FINANCE.write">
                            <DraftActions detail={detail} />
                        </Can>
                    )
                }
            />

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <SectionCard title="Billed services">
                    <InvoiceItemsTable
                        items={detail.items}
                        total={invoice.total}
                        label="Billed services"
                    />
                </SectionCard>

                <SectionCard title="Invoice details">
                    <DetailGrid
                        columns={1}
                        items={[
                            {
                                label: "Patient",
                                value: <PatientName {...invoice} />,
                            },
                            { label: "Billing period", value: dates },
                            {
                                label: "Payment due",
                                value: day(invoice.dueDate),
                            },
                            ...(invoice.paidAt
                                ? [
                                      {
                                          label: "Paid",
                                          value: when(invoice.paidAt),
                                      },
                                  ]
                                : []),
                            {
                                label: "Billed to",
                                value: detail.recipientName || NOT_RECORDED,
                            },
                            {
                                label:
                                    detail.recipient === "FAMILY"
                                        ? "Family contact email"
                                        : "Patient email",
                                value: detail.contactEmail || NOT_RECORDED,
                            },
                        ]}
                    />
                    <hr className="border-border" />
                    <DetailGrid
                        columns={1}
                        items={[
                            {
                                label: "Generated by",
                                value: detail.createdByName || NOT_RECORDED,
                            },
                            {
                                label: "Generated at",
                                value: when(invoice.createdAt),
                            },
                        ]}
                    />
                </SectionCard>
            </div>

            <ActivityCard history={history} />
        </div>
    );
}

function ActivityCard({ history }: { history: readonly Activity[] }) {
    return (
        <SectionCard title="Invoice activity">
            {history.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    Nothing recorded yet.
                </p>
            ) : (
                <SimpleTable
                    label="Invoice activity"
                    headers={["Date and Time", "Actor", "Event", "Details"]}
                    rows={newestFirst(history).map(
                        ({ id, at, actorName, event, note }) => ({
                            id,
                            cells: [
                                when(at),
                                actorName || "System",
                                /^[A-Z0-9_ ]+$/.test(event)
                                    ? humanizeEnum(event)
                                    : event,
                                note || "None",
                            ],
                        }),
                    )}
                />
            )}
        </SectionCard>
    );
}

/** Delete, Edit, and Review & Send, while it is a draft (AC-23). */
function DraftActions({ detail }: { detail: InvoiceDetail }) {
    const { invoice } = detail;
    const { id, reference } = invoice;
    const queryClient = useQueryClient();
    const user = useAppSelector(selectUser);
    const { leave, deletedElsewhere } = useLeaveInvoice(id);
    const sending = useMutation(financeMutations.sendInvoice(queryClient, id));
    const deleting = useMutation(financeMutations.deleteInvoice(id));
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [asking, setAsking] = React.useState(false);

    /** Goes ahead only on the draft exactly as it is shown here. */
    const onThisDraft = (send: () => Promise<unknown>, recheck?: () => void) =>
        act({
            queryClient,
            section: "invoices",
            id,
            read: () => financeApi.invoice(id),
            allowed: now =>
                now.invoice.status === "DRAFT" && sameInvoice(now, detail),
            send,
            recheck,
            onGone: deletedElsewhere,
        });
    const deleted = () => {
        notify.success("Draft deleted", `${reference} is gone from the list.`);
        leave();
    };
    /** After a lost answer: gone now means the delete worked. */
    const checkDeleted = async () => {
        try {
            await financeApi.invoice(id);
        } catch (thrown) {
            if (toApiClientError(thrown).status === 404) return deleted();
        }
        askAgain(queryClient, "invoices");
    };

    return (
        <>
            <Button
                variant="destructive-outline"
                size="lg"
                onClick={() => setAsking(true)}
            >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                Delete
            </Button>
            <Link
                href={`/finance/invoices/edit/${encodeURIComponent(id)}`}
                className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
                <PencilIcon data-icon="inline-start" aria-hidden="true" />
                Edit
            </Link>
            <Button size="lg" onClick={() => setSheetOpen(true)}>
                <SendIcon data-icon="inline-start" aria-hidden="true" />
                Review & Send
            </Button>
            <ConfirmDialog
                open={asking}
                onOpenChange={setAsking}
                tone="danger"
                title="Delete this draft?"
                description={`${reference} for ${invoice.patientName || "this patient"} is deleted for good.`}
                confirmLabel="Delete Draft"
                onConfirm={async () => {
                    mustBeSaved(
                        await onThisDraft(
                            () => deleting.mutateAsync(),
                            () => void checkDeleted(),
                        ),
                    );
                    deleted();
                }}
            />
            <InvoiceSheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                invoice={viewOf(detail, user?.fullName ?? null)}
                onSend={async () => {
                    mustBeSaved(await onThisDraft(() => sending.mutateAsync()));
                    notify.success(
                        "Invoice sent",
                        `${reference} was sent to ${detail.recipientName || "the recipient"}.`,
                    );
                }}
            />
        </>
    );
}
