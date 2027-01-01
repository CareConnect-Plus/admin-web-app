"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { CheckboxField } from "@/components/form/checkbox-field";
import { DateField } from "@/components/form/date-field";
import { TextareaField } from "@/components/form/textarea-field";
import { QueryErrorState } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import {
    refreshTenants,
    showVersion,
    tenantsMutations,
    tenantsQueries,
} from "@/features/tenants/api/tenantsQueries";
import { Field, dateText } from "@/features/tenants/components/TenantBits";
import {
    FIELD_CLASS,
    TenantDialog,
    type TenantDialogProps,
} from "@/features/tenants/components/TenantDialogs";
import { useRecordPaymentController } from "@/features/tenants/hooks/useRecordPaymentController";
import {
    paymentSettled,
    paymentSent,
    selectUnconfirmedPayment,
} from "@/features/tenants/reducer/paymentsSlice";
import {
    paymentFacts,
    paymentMoved,
    type PaymentFacts,
} from "@/features/tenants/safety";
import { DETAILS_MAX } from "@/features/tenants/tenantLabels";
import type { RecordPaymentInput, Tenant } from "@/features/tenants/types";
import { isRetryable, toApiClientError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

const CYCLE: Record<NonNullable<Tenant["billingCycle"]>, string> = {
    MONTHLY: "one month",
    ANNUAL: "one year",
};

const MAYBE_RECORDED = "This payment may already be recorded.";
const DEACTIVATED =
    "This tenant was deactivated, so no payment can be recorded for it.";

/** What a check after a lost answer, or just before sending, has to say. */
type Notice =
    | "moved" // Changed before sending, so nothing was sent.
    | "not-checked" // Could not read before sending, so nothing was sent.
    | "lost-unread" // The answer was lost, and the tenant could not be read.
    | null;

/**
 * Record Payment (spec 0029 AC-16, AC-17). Not drawn in the Figma. Two records
 * of one payment move the renewal twice, so the tenant is read when this opens,
 * before sending, and again when the answer is lost. What it shows only
 * changes together with a warning, and nothing is ever sent again by itself.
 * Give it a new `turn`, also as its `key`, each time it opens.
 */
export function RecordPaymentDialog({
    tenant,
    turn,
    ...dialog
}: TenantDialogProps & { tenant: Tenant; turn: number }) {
    const { id, name } = tenant;
    const queryClient = useQueryClient();
    const dispatch = useAppDispatch();
    const recording = useMutation(
        tenantsMutations.recordPayment(queryClient, id),
    );
    const opening = useQuery({
        ...tenantsQueries.opening(id, turn),
        enabled: dialog.open,
    });
    const [later, setLater] = React.useState<PaymentFacts | null>(null);
    const [notice, setNotice] = React.useState<Notice>(null);
    const kept = later ?? (opening.data ? paymentFacts(opening.data) : null);
    const stored = useAppSelector(state => selectUnconfirmedPayment(state, id));
    // While one is being sent, its own mark is no reason to warn yet.
    const [sending, setSending] = React.useState<{
        earlier: PaymentFacts | null;
    } | null>(null);
    /** The tenant just before a payment whose answer never came. */
    const unconfirmed = sending ? sending.earlier : stored;

    const change = (open: boolean) => {
        // The admin may be on the way to Subscription History to check.
        if (!open && unconfirmed) void refreshTenants(queryClient);
        dialog.onOpenChange(open);
    };

    /** Reads again and shows it, here and on the page behind. */
    const look = async () => {
        const now = await tenantsApi.version(id);
        return {
            facts: paymentFacts(now),
            show: () => {
                setLater(paymentFacts(now));
                showVersion(queryClient, id, now);
            },
        };
    };

    const save = async (input: RecordPaymentInput) => {
        if (!kept) return;
        setNotice(null);

        const before = await look().catch(() => null);
        if (!before) {
            setNotice("not-checked");
            return;
        }
        if (before.facts.deactivated || paymentMoved(kept, before.facts)) {
            before.show();
            setNotice("moved");
            void formik.setFieldValue("checked", false);
            return;
        }

        // Marked first: this page may be gone before the answer comes.
        const earlier = stored;
        setSending({ earlier });
        dispatch(paymentSent({ tenantId: id, before: kept }));
        try {
            const answer = await recording.mutateAsync(input);
            dispatch(paymentSettled(id));
            // `tenant` is optional in the contract.
            const renewalDate = (answer.tenant as Tenant | undefined)
                ?.renewalDate;
            notify.success(
                "Payment recorded successfully",
                renewalDate
                    ? `The subscription for ${name} now renews on ${formatDate(renewalDate)}.`
                    : `The payment for ${name} has been recorded.`,
            );
            dialog.onOpenChange(false);
        } catch (thrown) {
            const error = toApiClientError(thrown);
            // Refused, so nothing was recorded. An earlier one may still be.
            if (error.status !== null && !isRetryable(error)) {
                if (!earlier) dispatch(paymentSettled(id));
                setSending(null);
                if (error.code !== "SESSION_ENDED")
                    notify.error("Payment not recorded", error.message);
                return;
            }
            void formik.setFieldValue("checked", false);
            const after = await look().catch(() => null);
            if (after) after.show();
            else setNotice("lost-unread");
            setSending(null);
        }
    };
    const { formik, today, isLoading } = useRecordPaymentController({
        onSave: save,
    });

    const warning = kept && warningFor({ kept, notice, unconfirmed });
    const moves =
        kept?.renewalDate &&
        `Recording this payment moves the renewal date on by ${
            kept.billingCycle ? CYCLE[kept.billingCycle] : "one billing cycle"
        }.`;

    return (
        <TenantDialog
            {...dialog}
            onOpenChange={change}
            title="Record Payment"
            description={`Record a subscription payment from ${name}.`}
            formik={formik}
            isLoading={isLoading}
            actionLabel="Record Payment"
            hideAction={kept?.deactivated}
            blockedReason={
                !kept
                    ? "Wait for the renewal details first"
                    : unconfirmed && !formik.values.checked
                      ? "Confirm that you checked Subscription History first"
                      : null
            }
        >
            {kept ? (
                <>
                    {warning && <Alert tone="warning">{warning}</Alert>}
                    <dl className="grid grid-cols-2 gap-4">
                        <Field label="Current renewal date">
                            {dateText(kept.renewalDate)}
                        </Field>
                        <Field label="Last payment date">
                            {dateText(kept.lastPaymentOn)}
                        </Field>
                    </dl>
                    {!kept.deactivated && (
                        <>
                            <p className="text-muted-foreground text-sm">
                                {moves || "No renewal date is set."}
                            </p>
                            <DateField
                                label="Payment Date"
                                maxDate={today}
                                className={FIELD_CLASS}
                                field={formik.getFieldProps("paidOn")}
                                meta={formik.getFieldMeta("paidOn")}
                                helpers={formik.getFieldHelpers("paidOn")}
                            />
                            <TextareaField
                                label="Note (optional)"
                                placeholder="Add a payment reference or a note…"
                                maxLength={DETAILS_MAX}
                                className={`${FIELD_CLASS} [&>textarea]:h-21.5 [&>textarea]:min-h-21.5`}
                                field={formik.getFieldProps("note")}
                                meta={formik.getFieldMeta("note")}
                            />
                            {unconfirmed && (
                                <CheckboxField
                                    label="I checked Subscription History"
                                    hint="Close this and open Renewal Details to see it."
                                    field={formik.getFieldProps({
                                        name: "checked",
                                        type: "checkbox",
                                    })}
                                    meta={formik.getFieldMeta("checked")}
                                />
                            )}
                        </>
                    )}
                </>
            ) : opening.isError ? (
                <QueryErrorState
                    error={opening.error}
                    onRetry={() => void opening.refetch()}
                    title="We could not load the renewal details"
                    className="py-6"
                />
            ) : (
                <div aria-busy="true" className="flex flex-col gap-4">
                    <span role="status" className="sr-only">
                        Loading the renewal details
                    </span>
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-28 w-full" />
                </div>
            )}
        </TenantDialog>
    );
}

function warningFor({
    kept,
    notice,
    unconfirmed,
}: {
    kept: PaymentFacts;
    notice: Notice;
    unconfirmed: PaymentFacts | null;
}) {
    if (kept.deactivated) return DEACTIVATED;
    if (notice === "lost-unread")
        return "We could not check whether this payment was recorded. Check Subscription History before you try again.";
    if (notice === "not-checked")
        return "We could not check this tenant just now, so nothing was sent. Try again.";
    if (notice === "moved")
        return `${MAYBE_RECORDED} This tenant changed after you opened this, so nothing was sent. Check the dates below before you record it.`;
    if (!unconfirmed) return null;
    return paymentMoved(unconfirmed, kept)
        ? MAYBE_RECORDED
        : "We could not confirm this payment. Check Subscription History before you try again.";
}
