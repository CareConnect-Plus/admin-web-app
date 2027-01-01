"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import {
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import {
    DetailColumns,
    EmptyNote,
    nameOf,
    PatientAction,
    ToneBadge,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import { Loaded } from "@/features/patients/components/PatientGate";
import {
    NOTE_MAX,
    TEXT_MAX,
} from "@/features/patients/hooks/useHealthRecordController";
import {
    SELF,
    useWithdrawConsentController,
} from "@/features/patients/hooks/useWithdrawConsentController";
import {
    CONSENT_EVENT,
    CONSENT_STATE,
    DOWNSTREAM,
    optionsOf,
    RELATIONSHIPS,
    styleOf,
    textOptions,
    WITHDRAW_METHODS,
    wordOf,
} from "@/features/patients/patientLabels";
import type {
    Consent,
    ConsentEvent,
    PatientDetail,
    WithdrawInput,
} from "@/features/patients/types";
import { DetailCard } from "@/features/training/components/TrainingBits";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

/** Withdrawing this one also unlinks the devices (API docs). */
const DEVICE_CONSENT = "DEVICE_DATA_INTEGRATION";

/** Consents (Figma node 4458:50508). */
export function ConsentsTab({ patient }: { patient: PatientDetail }) {
    const query = useQuery(patientsQueries.consents(patient.id));
    const queryClient = useQueryClient();
    const withdrawal = useMutation(
        patientsMutations.withdrawConsent(queryClient, patient.id),
    );
    const withdrawing = useDialogItem<Consent>();
    const topRef = React.useRef<HTMLDivElement>(null);

    const withdraw = async (consent: Consent, input: WithdrawInput) => {
        if (!consent.code) return;
        await withdrawal.mutateAsync({ code: consent.code, input });
        withdrawing.setOpen(false);
        notify.success(
            "Consent withdrawal recorded",
            `${consent.title} has been withdrawn for ${nameOf(patient)}.`,
        );
    };

    return (
        <div ref={topRef} tabIndex={-1} className="outline-none">
            <Loaded query={query} label="the consents">
                {({ consents, history }) => (
                    <DetailColumns
                        main={consents.map(consent => (
                            <ConsentCard
                                key={consent.code ?? consent.title}
                                patient={patient}
                                consent={consent}
                                onWithdraw={withdrawing.show}
                            />
                        ))}
                        side={
                            <DetailCard title="Patient consent history">
                                {history.length === 0 ? (
                                    <EmptyNote>
                                        No consent recorded yet.
                                    </EmptyNote>
                                ) : (
                                    <ol className="divide-border flex flex-col divide-y [&>li:not(:first-child)]:pt-5 [&>li:not(:last-child)]:pb-4">
                                        {history.map(event => (
                                            <li key={event.id}>
                                                <HistoryEntry event={event} />
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </DetailCard>
                        }
                    />
                )}
            </Loaded>
            <FormDialog
                open={withdrawing.open}
                onOpenChange={withdrawing.setOpen}
                title="Record Consent Withdrawal"
                description="Record a request to withdraw an existing consent."
                returnFocusTo={topRef}
            >
                {withdrawing.item && (
                    <WithdrawFields
                        consent={withdrawing.item}
                        granted={query.data?.history.find(
                            event => event.code === withdrawing.item?.code,
                        )}
                        patient={patient}
                        onSave={withdraw}
                    />
                )}
            </FormDialog>
        </div>
    );
}

function ConsentCard({
    patient,
    consent,
    onWithdraw,
}: {
    patient: PatientDetail;
    consent: Consent;
    onWithdraw: (consent: Consent) => void;
}) {
    const { title, description, status, downstreamState } = consent;
    return (
        <DetailCard
            title={title}
            description={description}
            badge={<ToneBadge style={styleOf(CONSENT_STATE, status)} />}
        >
            <div className="border-border bg-muted text-muted-foreground flex flex-col gap-1.5 rounded-md border p-4 text-base leading-[normal]">
                <span>Downstream System State</span>
                <span className="text-foreground font-medium">
                    {downstreamState
                        ? DOWNSTREAM[downstreamState]
                        : "Not active"}
                </span>
                {consent.required && <span>Required for care</span>}
            </div>
            <div className="flex min-h-11 items-center justify-between gap-4">
                <span className="text-foreground text-base leading-[normal] font-semibold">
                    {stateText(consent)}
                </span>
                {consent.canWithdraw && (
                    <PatientAction patient={patient}>
                        <Button
                            variant="destructive-outline"
                            size="lg"
                            className="gap-2 text-base font-semibold"
                            aria-label={`Record withdrawal of ${title}`}
                            onClick={() => onWithdraw(consent)}
                        >
                            <EditIcon className="size-6" />
                            Record withdrawal
                        </Button>
                    </PatientAction>
                )}
            </div>
        </DetailCard>
    );
}

function stateText({ status, withdrawnAt }: Consent) {
    if (status === "ACTIVE") return "Active & valid";
    if (status === "PENDING_REVIEW") return "Waiting for review";
    if (status === "NOT_CAPTURED") return "Not captured yet";
    return withdrawnAt
        ? `Withdrawn on ${formatDate(withdrawnAt)}`
        : "Withdrawn";
}

/** One consent event, in the history and at the top of the withdrawal dialog. */
function HistoryEntry({ event }: { event: ConsentEvent }) {
    const label = "text-muted-foreground text-sm leading-[normal]";
    const value = "text-foreground text-base leading-[normal] font-medium";
    return (
        <div className="flex flex-col gap-3">
            <span className="text-foreground text-base leading-[normal] font-semibold">
                {event.title}
            </span>
            <span className={cn(label, "flex justify-between gap-3")}>
                <span>{event.reference}</span>
                <span>{formatDateTime(event.createdAt)}</span>
            </span>
            <dl className="grid grid-cols-2 gap-x-1 gap-y-3 [&>div]:flex [&>div]:flex-col [&>div]:gap-1.5 [&>div:nth-child(even)]:items-end [&>div:nth-child(even)]:text-right">
                <div>
                    <dt className={label}>Status</dt>
                    <dd>
                        <ToneBadge
                            style={styleOf(CONSENT_EVENT, event.event)}
                        />
                    </dd>
                </div>
                <div>
                    <dt className={label}>Method</dt>
                    <dd className={value}>
                        {wordOf(WITHDRAW_METHODS, event.method) ||
                            "Not recorded"}
                    </dd>
                </div>
                <div>
                    <dt className={label}>Requested/Signed by</dt>
                    <dd className={value}>
                        {event.requestedBy
                            ? [
                                  event.requestedBy,
                                  event.relationship &&
                                      `(${event.relationship})`,
                              ]
                                  .filter(Boolean)
                                  .join(" ")
                            : "Not recorded"}
                    </dd>
                </div>
                <div>
                    <dt className={label}>Processed by</dt>
                    <dd className={value}>
                        {event.processedBy ?? "Not recorded"}
                    </dd>
                </div>
            </dl>
            {event.reason && (
                <p className="text-foreground text-sm leading-[normal]">
                    {`Reason: ${event.reason}`}
                </p>
            )}
        </div>
    );
}

function WithdrawFields({
    consent,
    granted,
    patient,
    onSave,
}: {
    consent: Consent;
    /** The latest event for this consent, shown above the fields. */
    granted: ConsentEvent | undefined;
    patient: PatientDetail;
    onSave: (consent: Consent, input: WithdrawInput) => Promise<void>;
}) {
    const { formik, filled } = useWithdrawConsentController({
        patientName: patient.fullName ?? "",
        onSave: input => onSave(consent, input),
    });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Confirm Withdrawal"
            blocked={filled ? null : FILL_FIRST}
        >
            <div className="bg-muted rounded-md p-4">
                {granted ? (
                    <HistoryEntry event={granted} />
                ) : (
                    <span className="text-foreground text-base leading-[normal] font-semibold">
                        {consent.title}
                    </span>
                )}
            </div>
            {consent.code === DEVICE_CONSENT && (
                <Alert tone="warning">
                    Withdrawing this also unlinks the patient&apos;s devices, so
                    new readings stop.
                </Alert>
            )}
            <TextField
                label="Requested By"
                placeholder="Enter the person's full name"
                autoComplete="off"
                maxLength={TEXT_MAX}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("requestedBy")}
                meta={formik.getFieldMeta("requestedBy")}
            />
            <SelectField
                label="Relationship to Patient"
                placeholder="Select relationship"
                options={textOptions([SELF, ...RELATIONSHIPS])}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("relationship")}
                meta={formik.getFieldMeta("relationship")}
                helpers={formik.getFieldHelpers("relationship")}
            />
            <SelectField
                label="Method"
                placeholder="Select how they asked"
                options={optionsOf(WITHDRAW_METHODS)}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("method")}
                meta={formik.getFieldMeta("method")}
                helpers={formik.getFieldHelpers("method")}
            />
            <TextareaField
                label="Withdrawal Reason / Notes"
                placeholder="Enter the reason for consent withdrawal"
                maxLength={NOTE_MAX}
                className={cn(
                    DIALOG_FIELD,
                    "**:data-[slot=textarea]:min-h-26.25",
                )}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
            />
        </DialogForm>
    );
}
