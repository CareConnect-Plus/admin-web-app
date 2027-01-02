"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, XIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    HistoryCard,
    NOT_RECORDED,
    StateBadge,
    TextLink,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import { CollectionActions } from "@/features/finance/components/direct-debit/CollectionActions";
import { AmountRow, NotYet } from "@/features/finance/components/FinanceBits";
import {
    PatientName,
    ReasonWindow,
    SimpleTable,
    day,
    financeBreadcrumb,
    money,
    period,
} from "@/features/finance/components/FinanceKit";
import {
    COLLECTION_STATUS,
    FREQUENCY,
    MANDATE_STATUS,
} from "@/features/finance/components/financeStatus";
import { bankText } from "@/features/finance/components/payouts/PayoutsScreen";
import { act, mustBeSaved } from "@/features/finance/lib/act";
import { newestCollections } from "@/features/finance/lib/collections";
import type {
    Collection,
    MandateDetail,
    MandateRow,
} from "@/features/finance/types";
import { wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import { notify } from "@/lib/notify";

const BREADCRUMB = financeBreadcrumb(
    { label: "Direct debit", href: "/finance/direct-debit" },
    "Direct debit detail",
);

/**
 * One mandate (spec 0010): its newest collection, every collection with what
 * it can still do, the bank account and the history.
 */
export function DirectDebitDetailScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.mandate(id));
    return (
        <RecordPage query={query} label="this mandate">
            {detail => <Mandate detail={detail} />}
        </RecordPage>
    );
}

function Mandate({
    detail: { mandate, collections, history },
}: {
    detail: MandateDetail;
}) {
    const rows = newestCollections(collections);
    const newest: Collection | undefined = rows[0];
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={mandate.patientName || NOT_RECORDED}
                titleAddon={
                    <StateBadge
                        styles={MANDATE_STATUS}
                        value={mandate.status}
                    />
                }
                description={mandate.reference}
                breadcrumb={BREADCRUMB}
                actions={
                    <Can permission="FINANCE.write">
                        {/* ASSUMED: a pending mandate can be cancelled too. */}
                        {mandate.status !== "CANCELLED" && (
                            <CancelAction mandate={mandate} />
                        )}
                        {mandate.status === "PENDING" && (
                            <ActivateAction mandate={mandate} />
                        )}
                    </Can>
                }
            />

            {mandate.status === "CANCELLED" && (
                <Alert
                    tone="neutral"
                    title={`Cancelled ${when(mandate.cancelledAt)}`}
                >
                    {mandate.cancelReason || "No reason was recorded."}
                </Alert>
            )}
            {newest?.status === "FAILED" && (
                <Alert
                    tone="danger"
                    title={`The last collection of ${money(newest.amount)} failed`}
                >
                    {newest.failureReason || "No reason was recorded."}
                </Alert>
            )}

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    {newest ? (
                        <NewestCollection
                            collection={newest}
                            mandate={mandate}
                        />
                    ) : (
                        <SectionCard title="Collection breakdown">
                            <p className="text-muted-foreground text-sm">
                                No collections yet
                            </p>
                        </SectionCard>
                    )}
                    {rows.length > 0 && (
                        <CollectionsCard mandate={mandate} rows={rows} />
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Mandate details">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Patient",
                                    value: <PatientName {...mandate} />,
                                },
                                {
                                    label: "Debit amount",
                                    value: money(mandate.amount),
                                },
                                {
                                    label: "Collection frequency",
                                    value:
                                        wordOf(FREQUENCY, mandate.frequency) ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Mandate bank",
                                    value: bankText(mandate),
                                },
                                {
                                    label: "Account name",
                                    value: mandate.accountName || NOT_RECORDED,
                                },
                                {
                                    label: "Registration date",
                                    value: day(mandate.createdAt),
                                },
                                {
                                    label: "Registered by",
                                    value:
                                        mandate.registeredByName ||
                                        NOT_RECORDED,
                                },
                            ]}
                        />
                        <hr className="border-border" />
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Next scheduled debit",
                                    value: mandate.nextDebitOn
                                        ? day(mandate.nextDebitOn)
                                        : "None scheduled",
                                },
                            ]}
                        />
                    </SectionCard>
                    <HistoryCard
                        title="Direct debit audit history"
                        history={history}
                    />
                </div>
            </div>
        </div>
    );
}

const invoiceLink = ({ invoiceId }: Collection) =>
    invoiceId && (
        <TextLink href={`/finance/invoices/${encodeURIComponent(invoiceId)}`}>
            View invoice
        </TextLink>
    );

/** The Figma's three cards, for the newest collection. */
function NewestCollection({
    collection,
    mandate,
}: {
    collection: Collection;
    mandate: MandateRow;
}) {
    const received = collection.status === "SUCCESSFUL";
    return (
        <>
            <SectionCard title="Collection breakdown">
                <DetailGrid
                    columns={2}
                    items={[
                        {
                            label: "Billing period",
                            value: period(
                                collection.periodStart,
                                collection.periodEnd,
                            ),
                        },
                        {
                            label: "Last attempt",
                            value: when(collection.attemptedAt),
                        },
                        {
                            label: "Collection amount",
                            value: money(collection.amount),
                        },
                        {
                            label: "Attempts",
                            value: String(collection.attempts),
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
                                <StateBadge
                                    styles={COLLECTION_STATUS}
                                    value={collection.status}
                                />
                            ),
                        },
                        ...(collection.status === "FAILED"
                            ? [
                                  {
                                      label: "Failure reason",
                                      value:
                                          collection.failureReason ||
                                          NOT_RECORDED,
                                  },
                              ]
                            : []),
                    ]}
                />
                <hr className="border-border" />
                <AmountRow
                    label="Amount collected"
                    hint={
                        received
                            ? "Received from the patient's bank"
                            : "Nothing received for this period"
                    }
                    amount={
                        received ? (
                            money(collection.amount)
                        ) : (
                            <NotYet label="Nothing received" />
                        )
                    }
                    emphasis
                />
            </SectionCard>
            <SectionCard title="Billing & invoice reconciliation">
                <DetailGrid
                    columns={2}
                    items={[
                        {
                            label: "Expected debit",
                            value: money(mandate.amount),
                        },
                        {
                            label: "Linked invoice",
                            value: invoiceLink(collection) || "No invoice",
                        },
                    ]}
                />
            </SectionCard>
        </>
    );
}

/** Every collection, so an older one can still be finished (AC-18). */
function CollectionsCard({
    mandate,
    rows,
}: {
    mandate: MandateRow;
    rows: readonly Collection[];
}) {
    const mayWrite = useCan("FINANCE.write");
    return (
        <SectionCard title="All collections">
            <SimpleTable
                label="All collections"
                headers={[
                    "Billing period",
                    "Amount",
                    "Status",
                    "Attempts",
                    mayWrite ? "Action" : "Invoice",
                ]}
                rows={rows.map(collection => ({
                    id: collection.id,
                    cells: [
                        period(collection.periodStart, collection.periodEnd),
                        money(collection.amount),
                        <span
                            key="status"
                            className="flex flex-col items-start gap-1"
                        >
                            <StateBadge
                                styles={COLLECTION_STATUS}
                                value={collection.status}
                            />
                            {collection.status === "FAILED" &&
                                collection.failureReason}
                        </span>,
                        collection.attempts,
                        <React.Fragment key="action">
                            {invoiceLink(collection)}
                            {mayWrite && (
                                <CollectionActions
                                    // A new status or attempt starts with
                                    // closed windows.
                                    key={`${collection.status}:${collection.attempts}`}
                                    mandate={mandate}
                                    collection={collection}
                                />
                            )}
                        </React.Fragment>,
                    ],
                }))}
            />
        </SectionCard>
    );
}

function CancelAction({ mandate }: { mandate: MandateRow }) {
    const queryClient = useQueryClient();
    const cancelling = useMutation(
        financeMutations.cancelMandate(queryClient, mandate.id),
    );
    const [open, setOpen] = React.useState(false);
    const save = async (reason: string) => {
        const result = await act({
            queryClient,
            section: "mandates",
            id: mandate.id,
            read: () => financeApi.mandate(mandate.id),
            allowed: now => now.mandate.status !== "CANCELLED",
            send: () => cancelling.mutateAsync(reason),
        });
        if (result === "saved")
            notify.success(
                "Mandate cancelled",
                "No further debits run on this mandate.",
            );
        return result;
    };
    return (
        <>
            <Button variant="secondary" size="lg" onClick={() => setOpen(true)}>
                <XIcon data-icon="inline-start" aria-hidden="true" />
                Cancel Mandate
            </Button>
            <ReasonWindow
                open={open}
                onOpenChange={setOpen}
                title="Cancel this mandate?"
                description={`No further debits run on ${mandate.patientName || "this patient"}'s mandate. You cannot turn it back on.`}
                label="Cancellation Reason"
                placeholder="Say why the mandate is cancelled"
                requiredMessage="Enter a reason"
                submitLabel="Confirm Cancellation"
                destructive
                onSave={save}
            />
        </>
    );
}

function ActivateAction({ mandate }: { mandate: MandateRow }) {
    const queryClient = useQueryClient();
    const activating = useMutation(
        financeMutations.activateMandate(queryClient, mandate.id),
    );
    const [open, setOpen] = React.useState(false);
    const activate = async () => {
        mustBeSaved(
            await act({
                queryClient,
                section: "mandates",
                id: mandate.id,
                read: () => financeApi.mandate(mandate.id),
                allowed: now => now.mandate.status === "PENDING",
                send: () => activating.mutateAsync(),
            }),
        );
        notify.success(
            "Mandate activated",
            "It joins the next collection run once its debit date comes.",
        );
    };
    return (
        <>
            <Button size="lg" onClick={() => setOpen(true)}>
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
                Activate Mandate
            </Button>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                tone="info"
                title="Did the bank approve this mandate?"
                description={`Activate only after ${mandate.bankName || "the bank"} approved it. Collection runs then include ${mandate.patientName || "this patient"}.`}
                confirmLabel="Yes, Activate"
                onConfirm={activate}
            />
        </>
    );
}
