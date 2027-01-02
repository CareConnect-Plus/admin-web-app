"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DateField } from "@/components/form/date-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DetailGrid } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import { financeApi } from "@/features/finance/api/financeApi";
import { financeMutations } from "@/features/finance/api/financeQueries";
import {
    ResultWindow,
    day,
    money,
    period,
} from "@/features/finance/components/FinanceKit";
import { useConvertController } from "@/features/finance/hooks/useMandateControllers";
import { act, mustBeSaved } from "@/features/finance/lib/act";
import { todayInLagos } from "@/features/finance/lib/days";
import type {
    Collection,
    MandateDetail,
    MandateRow,
} from "@/features/finance/types";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { notify } from "@/lib/notify";
import type { SaveResult } from "@/lib/saving";

type Props = { mandate: MandateRow; collection: Collection };

/** What one collection can still do: each status has its own (AC-18). */
export function CollectionActions({ mandate, collection }: Props) {
    if (collection.status === "PENDING")
        return <RecordResult mandate={mandate} collection={collection} />;
    if (collection.status === "FAILED")
        return (
            <span className="flex flex-wrap gap-2">
                {/* ASSUMED: only an active mandate can be debited again. */}
                {mandate.status === "ACTIVE" && (
                    <Retry mandate={mandate} collection={collection} />
                )}
                <Convert mandate={mandate} collection={collection} />
            </span>
        );
    return null;
}

/** Reads the whole mandate again, then acts only if `still` holds for it. */
function useCollectionAct({ mandate, collection }: Props) {
    const queryClient = useQueryClient();
    return (
        still: (now: Collection, mandate: MandateRow) => boolean,
        send: () => Promise<unknown>,
    ) =>
        act<MandateDetail>({
            queryClient,
            section: "mandates",
            id: mandate.id,
            read: () => financeApi.mandate(mandate.id),
            allowed: now => {
                const latest = now.collections.find(
                    ({ id }) => id === collection.id,
                );
                return latest !== undefined && still(latest, now.mandate);
            },
            send,
        });
}

const aboutRow = ({ mandate, collection }: Props) => (
    <DetailGrid
        columns={2}
        items={[
            { label: "Patient", value: mandate.patientName || NOT_RECORDED },
            { label: "Amount", value: money(collection.amount) },
            {
                label: "Billing period",
                value: period(collection.periodStart, collection.periodEnd),
            },
        ]}
    />
);

function RecordResult(props: Props) {
    const { mandate, collection } = props;
    const queryClient = useQueryClient();
    const recording = useMutation(
        financeMutations.recordCollection(
            queryClient,
            mandate.id,
            collection.id,
        ),
    );
    const send = useCollectionAct(props);
    const [open, setOpen] = React.useState(false);
    return (
        <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
                Record Result
            </Button>
            <ResultWindow
                open={open}
                onOpenChange={setOpen}
                title="Record collection result"
                description="Say how the debit ended at the bank."
                done={{ value: "SUCCESSFUL", label: "Successful" }}
                reasonHint="Such as the words the bank gave."
                onSave={async (status, failureReason) => {
                    const result = await send(
                        // A retry makes it pending again, for another debit.
                        now =>
                            now.status === "PENDING" &&
                            now.attempts === collection.attempts,
                        () =>
                            recording.mutateAsync({
                                status,
                                ...(failureReason ? { failureReason } : {}),
                            }),
                    );
                    if (result === "saved")
                        notify.success(
                            status === "SUCCESSFUL"
                                ? "Collection recorded as successful"
                                : "Collection recorded as failed",
                            status === "SUCCESSFUL"
                                ? `${money(collection.amount)} from ${mandate.patientName || "the patient"}.`
                                : "You can retry it or convert it to an invoice.",
                        );
                    return result;
                }}
            >
                {aboutRow(props)}
            </ResultWindow>
        </>
    );
}

function Retry(props: Props) {
    const { mandate, collection } = props;
    const queryClient = useQueryClient();
    const retrying = useMutation(
        financeMutations.retryCollection(
            queryClient,
            mandate.id,
            collection.id,
        ),
    );
    const send = useCollectionAct(props);
    const [open, setOpen] = React.useState(false);
    const retry = async () => {
        mustBeSaved(
            await send(
                (now, { status }) =>
                    now.status === "FAILED" &&
                    now.attempts === collection.attempts &&
                    status === "ACTIVE",
                () => retrying.mutateAsync(),
            ),
        );
        notify.success(
            "Collection ready to try again",
            "Record the result once the bank answers.",
        );
    };
    return (
        <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
                Retry
            </Button>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                tone="info"
                title="Retry this collection?"
                description={`${money(collection.amount)} for ${period(collection.periodStart, collection.periodEnd)} goes back to pending. Try the debit again at the bank, then record the result.`}
                confirmLabel="Retry Collection"
                onConfirm={retry}
            />
        </>
    );
}

function Convert(props: Props) {
    const { mandate, collection } = props;
    const queryClient = useQueryClient();
    const converting = useMutation(
        financeMutations.convertCollection(
            queryClient,
            mandate.id,
            collection.id,
        ),
    );
    const send = useCollectionAct(props);
    const [open, setOpen] = React.useState(false);
    const save = async (dueDate: string) => {
        // Also allowed on a cancelled mandate, so its last bill is not lost.
        const result = await send(
            now => now.status === "FAILED" && now.amount === collection.amount,
            () => converting.mutateAsync(dueDate),
        );
        if (result === "saved") {
            notify.success(
                "Invoice sent",
                `${money(collection.amount)} is due ${day(dueDate)}. The collection links to the invoice.`,
            );
            setOpen(false);
        }
        return result;
    };
    return (
        <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
                Convert to Invoice
            </Button>
            <FormDialog
                open={open}
                onOpenChange={setOpen}
                title="Convert to invoice"
                description="The invoice is sent to the patient right away."
            >
                <ConvertForm onSave={save}>{aboutRow(props)}</ConvertForm>
            </FormDialog>
        </>
    );
}

function ConvertForm({
    onSave,
    children,
}: {
    onSave: (dueDate: string) => Promise<SaveResult>;
    children: React.ReactNode;
}) {
    const formik = useConvertController({ onSave });
    return (
        <DialogForm formik={formik} submitLabel="Send Invoice" blocked={null}>
            {children}
            <DateField
                label="Due date"
                required
                minDate={todayInLagos()}
                field={formik.getFieldProps("dueDate")}
                meta={formik.getFieldMeta("dueDate")}
                helpers={formik.getFieldHelpers("dueDate")}
            />
        </DialogForm>
    );
}
