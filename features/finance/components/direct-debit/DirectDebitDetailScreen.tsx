"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileTextIcon, PlayIcon, WalletIcon, XIcon } from "lucide-react";

import { ReasonDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    AmountRow,
    AuditList,
    NotYet,
    StatusBadge,
    formatPeriod,
} from "@/features/finance/components/FinanceBits";
import {
    COLLECTION_STATUS,
    MANDATE_STATUS,
} from "@/features/finance/components/direct-debit/directDebitStatus";
import {
    InvoiceSheet,
    type InvoiceDraft,
} from "@/features/finance/components/invoices/InvoiceSheet";
import {
    findMandate,
    formatBank,
    type Mandate,
    type MandateAudit,
} from "@/features/finance/stubs/directDebit";
import { FINANCE_ADMIN } from "@/features/finance/stubs/people";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Direct debit", href: "/finance/direct-debit" },
    { label: "Direct debit detail" },
];

const CANCEL_REASON = { min: 10, max: 500 };
const MANUAL_INVOICE = "INV-2026-0110"; // STUB: the server assigns the number

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const now = () => new Date().toISOString();

/** This period's balance as a manual invoice draft. */
function manualInvoice(m: Mandate): InvoiceDraft {
    return {
        number: MANUAL_INVOICE,
        patient: m.patient,
        recipient: "FAMILY",
        periodStart: m.periodStart,
        periodEnd: m.periodEnd,
        dueDate: "2026-12-24T00:00:00+01:00", // STUB: due date policy not set
        issuedAt: now(),
        items: [
            {
                service: m.plan,
                quantity: 1,
                unit: "month",
                unitRate: m.amount,
            },
        ],
        generatedBy: FINANCE_ADMIN,
    };
}

/**
 * One direct debit mandate (spec 0010): the latest collection, its outcome,
 * the billing reconciliation and the mandate. A failed collection can be
 * retried or moved to a manual invoice; a mandate can be cancelled. UI only.
 */
export function DirectDebitDetailScreen({
    mandateRef,
}: {
    mandateRef: string;
}) {
    const initial = findMandate(mandateRef); // STUB: becomes the mandate query
    if (!initial) notFound();
    return <MandateDetail initial={initial} />;
}

function MandateDetail({ initial }: { initial: Mandate }) {
    // STUB: the server's record after each action, kept locally.
    const [m, setM] = React.useState(initial);
    const [cancelOpen, setCancelOpen] = React.useState(false);
    const [invoiceOpen, setInvoiceOpen] = React.useState(false);
    const [retrying, setRetrying] = React.useState(false);

    const failed = m.collectionStatus === "FAILED";
    const log = (entry: MandateAudit, patch: Partial<Mandate>) =>
        setM(current => ({
            ...current,
            ...patch,
            audit: [entry, ...current.audit],
        }));

    const retry = async () => {
        if (retrying) return;
        setRetrying(true);
        try {
            await wait(700); // STUB: becomes the retry collection mutation
            log(
                {
                    title: "Collection successful",
                    detail: "Debited on retry",
                    at: now(),
                },
                {
                    collectionStatus: "SUCCESSFUL",
                    failure: null,
                    lastCollectionAt: now(),
                    gatewayRef: `PSK-${m.ref.slice(4)}-RETRY`, // STUB:
                },
            );
            notify.success(
                "Collection successful",
                `${formatMoney(m.amount)} was collected from ${m.patient.name}.`,
            );
        } finally {
            setRetrying(false);
        }
    };

    const retryButton = (
        <Button size="lg" loading={retrying} onClick={retry}>
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Retry Collection
        </Button>
    );

    const actions =
        m.status === "CANCELLED" ? (
            m.invoiceRef ? (
                <Link
                    href={`/finance/invoices/${m.invoiceRef}`}
                    className={buttonVariants({ size: "lg" })}
                >
                    <FileTextIcon data-icon="inline-start" aria-hidden="true" />
                    View Invoice
                </Link>
            ) : undefined
        ) : (
            <Can permission="FINANCE.write">
                {m.status === "ACTIVE" && (
                    <Button
                        variant="secondary"
                        size="lg"
                        onClick={() => setCancelOpen(true)}
                    >
                        <XIcon data-icon="inline-start" aria-hidden="true" />
                        Cancel Mandate
                    </Button>
                )}
                {failed ? (
                    retryButton
                ) : (
                    <DisabledReason
                        reason={
                            m.status === "PENDING"
                                ? "The mandate is not active yet."
                                : "Only a failed collection can be retried."
                        }
                    >
                        {retryButton}
                    </DisabledReason>
                )}
            </Can>
        );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={m.patient.name}
                titleAddon={
                    <StatusBadge status={m.status} styles={MANDATE_STATUS} />
                }
                description={`${m.ref} · Patient ID: ${m.patient.code}`}
                breadcrumb={BREADCRUMB}
                actions={actions}
            />

            {failed && m.failure && (
                <Alert
                    tone="danger"
                    title={`Collection of ${formatMoney(m.amount)} failed on ${formatDate(m.collectionDate)} due to ${m.failure.reason} (Code ${m.failure.code})`}
                    action={
                        <Can permission="FINANCE.write">
                            <Button
                                variant="secondary"
                                onClick={() => setInvoiceOpen(true)}
                            >
                                Convert to manual invoice
                            </Button>
                        </Can>
                    }
                >
                    Retry the debit or convert this period’s balance to a manual
                    invoice.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Collection breakdown">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Billing period",
                                    value: formatPeriod(
                                        m.periodStart,
                                        m.periodEnd,
                                    ),
                                },
                                {
                                    label: "Collection frequency",
                                    value: m.frequency,
                                },
                                {
                                    label: "Care plan / Subscription",
                                    value: m.plan,
                                },
                                {
                                    label: "Collection date",
                                    value: formatDate(m.collectionDate),
                                },
                                {
                                    label: "Collection amount",
                                    value: formatMoney(m.amount),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Collection outcome & status">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Collection status",
                                    value: (
                                        <StatusBadge
                                            status={m.collectionStatus}
                                            styles={COLLECTION_STATUS}
                                        />
                                    ),
                                },
                                outcomeItem(m),
                            ]}
                        />
                        <hr className="border-border" />
                        <AmountRow
                            label="Amount collected"
                            hint={
                                m.collectionStatus === "SUCCESSFUL"
                                    ? "Received from the patient’s bank"
                                    : "Nothing received for this period"
                            }
                            amount={formatMoney(
                                m.collectionStatus === "SUCCESSFUL"
                                    ? m.amount
                                    : 0,
                            )}
                            emphasis
                        />
                    </SectionCard>

                    <SectionCard title="Billing & invoice reconciliation">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Expected debit",
                                    value: formatMoney(m.amount),
                                },
                                {
                                    label: "Linked invoice",
                                    value: m.invoiceRef ? (
                                        <Link
                                            href={`/finance/invoices/${m.invoiceRef}`}
                                            className={buttonVariants({
                                                variant: "link",
                                                className: "h-auto p-0",
                                            })}
                                        >
                                            {m.invoiceRef}
                                        </Link>
                                    ) : (
                                        <NotYet label="No invoice" />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Mandate details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Mandate status",
                                    value: (
                                        <StatusBadge
                                            status={m.status}
                                            styles={MANDATE_STATUS}
                                        />
                                    ),
                                },
                                {
                                    label: "Registration date",
                                    value: formatDate(m.registeredAt),
                                },
                                { label: "Mandate bank", value: formatBank(m) },
                            ]}
                        />
                        <hr className="border-border" />
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Next scheduled debit",
                                    value: m.nextDebitAt ? (
                                        formatDateTime(m.nextDebitAt)
                                    ) : (
                                        <NotYet label="None scheduled" />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Direct debit audit history">
                        <AuditList
                            items={m.audit.map(entry => ({
                                ...entry,
                                at: formatDateTime(entry.at),
                            }))}
                        />
                    </SectionCard>
                </div>
            </div>

            <ReasonDialog
                open={cancelOpen}
                onOpenChange={setCancelOpen}
                tone="danger"
                title="Cancel Mandate Mid-Billing-Period?"
                description={
                    <div className="flex flex-col gap-3">
                        <p>
                            {`${m.patient.name}’s mandate stops all future debits from ${formatBank(m)}.`}
                        </p>
                        <div className="border-warning-border bg-warning-tint rounded-md border px-3 py-2.5">
                            <p className="text-foreground font-semibold">
                                Safeguards
                            </p>
                            <ul className="text-subtle-foreground list-disc pl-5">
                                <li>No further debits run on this mandate.</li>
                                <li>
                                    This period’s unpaid balance moves to a
                                    manual invoice.
                                </li>
                                <li>The family contact is told by email.</li>
                            </ul>
                        </div>
                    </div>
                }
                reasonLabel="Cancellation Reason"
                min={CANCEL_REASON.min}
                max={CANCEL_REASON.max}
                confirmLabel="Confirm Cancellation"
                onConfirm={async reason => {
                    await wait(600); // STUB: becomes the cancel mandate mutation
                    log(
                        {
                            title: "Mandate cancelled",
                            detail: reason,
                            at: now(),
                        },
                        { status: "CANCELLED", nextDebitAt: null },
                    );
                    notify.success(
                        "Mandate cancelled",
                        `${m.patient.name}’s direct debit is cancelled.`,
                    );
                }}
            />

            <InvoiceSheet
                open={invoiceOpen}
                onOpenChange={setInvoiceOpen}
                invoice={invoiceOpen ? manualInvoice(m) : null}
                onSaveDraft={async () => {
                    await wait(400); // STUB: becomes the save draft mutation
                    log(
                        {
                            title: "Manual invoice drafted",
                            detail: `${MANUAL_INVOICE} saved as a draft`,
                            at: now(),
                        },
                        { invoiceRef: MANUAL_INVOICE },
                    );
                    notify.success(
                        "Draft saved",
                        `${MANUAL_INVOICE} is saved as a draft.`,
                    );
                }}
                onSend={async () => {
                    await wait(500); // STUB: becomes the convert to invoice mutation
                    log(
                        {
                            title: "Moved to manual invoice",
                            detail: `${MANUAL_INVOICE} sent to ${m.patient.familyContact.name}`,
                            at: now(),
                        },
                        {
                            collectionStatus: "INVOICED",
                            invoiceRef: MANUAL_INVOICE,
                        },
                    );
                    notify.success(
                        "Invoice sent",
                        `${MANUAL_INVOICE} was sent to ${m.patient.familyContact.email}.`,
                    );
                }}
            />
        </div>
    );
}

/** The second outcome field: why it failed, the gateway ref, or the invoice. */
function outcomeItem(m: Mandate) {
    if (m.collectionStatus === "INVOICED") {
        return { label: "Billing transition reference", value: m.invoiceRef };
    }
    if (m.failure) {
        return {
            label: "Failure reason",
            value: (
                <span className="text-danger">{`${m.failure.reason} (Code ${m.failure.code})`}</span>
            ),
        };
    }
    return {
        label: "Gateway reference",
        value: m.gatewayRef ?? <NotYet label="Not collected yet" />,
    };
}
