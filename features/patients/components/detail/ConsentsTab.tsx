"use client";

import * as React from "react";

import { TextareaField } from "@/components/form/textarea-field";
import { Button } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import {
    CONSENT_METHODS,
    type ConsentType,
} from "@/features/compliance/stubs/consent";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import {
    DetailColumns,
    EmptyNote,
    PatientAction,
    ToneBadge,
    useActor,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import { NOTE_MAX } from "@/features/patients/hooks/useHealthRecordController";
import { useWithdrawConsentController } from "@/features/patients/hooks/useWithdrawConsentController";
import {
    CONSENT_STATE,
    consentState,
    fullName,
    PATIENT_CONSENTS,
    plural,
} from "@/features/patients/patientLabels";
import { changePatientStub } from "@/features/patients/stubs/patients";
import type { Patient, PatientConsentEvent } from "@/features/patients/types";
import { DetailCard } from "@/features/training/components/TrainingBits";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const TYPES = Object.keys(PATIENT_CONSENTS) as ConsentType[];

/** STUB: what each consent switches on or off elsewhere, from the server later. */
function downstream(patient: Patient, type: ConsentType, granted: boolean) {
    if (type === "CARE")
        return granted
            ? ["Active home care visits enabled", "Care Plan #CP-2026-04"]
            : ["Home care visits are off", "No visit can be scheduled"];
    if (type === "NDPR_DATA_SHARING")
        return granted
            ? [
                  "External lab, pharmacy & specialist sharing active",
                  "NDPR Art. 2.2(a) Lawful Basis",
              ]
            : ["External sharing is off", "NDPR Art. 2.2(a) Lawful Basis"];
    const { devices } = patient.health;
    const names = devices.map(device => device.name).join(", ");
    if (devices.length === 0)
        return ["No device linked", "Link one from the health profile"];
    return [
        `${plural(devices.length, "linked wearable")} & RPM ${devices.length === 1 ? "device" : "devices"} ${granted ? "actively syncing" : "not syncing"}`,
        names,
    ];
}

/** Consents (Figma node 4458:50508). */
export function ConsentsTab({ patient }: { patient: Patient }) {
    const actor = useActor();
    const withdrawing = useDialogItem<PatientConsentEvent>();
    const topRef = React.useRef<HTMLDivElement>(null);

    const withdraw = async (event: PatientConsentEvent, reason: string) => {
        await changePatientStub(patient.id, p => ({
            ...p,
            consents: [
                {
                    ...event,
                    ref: `EVT-${Math.max(...p.consents.map(c => Number(c.ref.slice(4)))) + 1}`,
                    status: "WITHDRAWN",
                    at: new Date().toISOString(),
                    processedBy: actor.name,
                    reason,
                },
                ...p.consents,
            ],
        })); // STUB: becomes the withdraw consent mutation
        withdrawing.setOpen(false);
        notify.success(
            "Consent withdrawal recorded",
            `${PATIENT_CONSENTS[event.type].title} has been withdrawn for ${fullName(patient)}.`,
        );
    };

    return (
        <div ref={topRef} tabIndex={-1} className="outline-none">
            <DetailColumns
                main={TYPES.map(type => (
                    <ConsentCard
                        key={type}
                        patient={patient}
                        type={type}
                        onWithdraw={withdrawing.show}
                    />
                ))}
                side={
                    <DetailCard title="Patient consent history">
                        {patient.consents.length === 0 ? (
                            <EmptyNote>No consent recorded yet.</EmptyNote>
                        ) : (
                            <ol className="divide-border flex flex-col divide-y [&>li:not(:first-child)]:pt-5 [&>li:not(:last-child)]:pb-4">
                                {patient.consents.map(event => (
                                    <li key={event.ref}>
                                        <ConsentEvent
                                            event={event}
                                            patient={patient}
                                        />
                                    </li>
                                ))}
                            </ol>
                        )}
                    </DetailCard>
                }
            />
            <FormDialog
                open={withdrawing.open}
                onOpenChange={withdrawing.setOpen}
                title="Record Consent Withdrawal"
                description="Record a request to withdraw an existing consent."
                returnFocusTo={topRef}
            >
                {withdrawing.item && (
                    <WithdrawFields
                        event={withdrawing.item}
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
    type,
    onWithdraw,
}: {
    patient: Patient;
    type: ConsentType;
    onWithdraw: (event: PatientConsentEvent) => void;
}) {
    const event = consentState(patient, type);
    const status = event?.status ?? "PENDING";
    const granted = status === "GRANTED";
    const { title, text } = PATIENT_CONSENTS[type];
    const [state, basis] = event
        ? downstream(patient, type, granted)
        : ["Not active", "Waiting for the patient's consent"];
    return (
        <DetailCard
            title={title}
            description={text}
            badge={<ToneBadge style={CONSENT_STATE[status]} />}
        >
            <div className="border-border bg-muted text-muted-foreground flex flex-col gap-1.5 rounded-md border p-4 text-base leading-[normal]">
                <span>Downstream System State</span>
                <span className="text-foreground font-medium">{state}</span>
                <span>{basis}</span>
            </div>
            <div className="flex min-h-11 items-center justify-between gap-4">
                <span className="text-foreground text-base leading-[normal] font-semibold">
                    {event === null
                        ? "Not captured yet"
                        : granted
                          ? "Active & valid"
                          : `Withdrawn on ${formatDate(event.at)}`}
                </span>
                {event && granted && (
                    <PatientAction patient={patient}>
                        <Button
                            variant="destructive-outline"
                            size="lg"
                            className="gap-2 text-base font-semibold"
                            aria-label={`Record withdrawal of ${title}`}
                            onClick={() => onWithdraw(event)}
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

/** One consent event, in the history and at the top of the withdrawal dialog. */
function ConsentEvent({
    event,
    patient,
}: {
    event: PatientConsentEvent;
    patient: Patient;
}) {
    const label = "text-muted-foreground text-sm leading-[normal]";
    const value = "text-foreground text-base leading-[normal] font-medium";
    return (
        <div className="flex flex-col gap-3">
            <span className="text-foreground text-base leading-[normal] font-semibold">
                {PATIENT_CONSENTS[event.type].title}
            </span>
            <span className={cn(label, "flex justify-between gap-3")}>
                <span>{event.ref}</span>
                <span>{formatDateTime(event.at)}</span>
            </span>
            <dl className="grid grid-cols-2 gap-x-1 gap-y-3 [&>div]:flex [&>div]:flex-col [&>div]:gap-1.5 [&>div:nth-child(even)]:items-end [&>div:nth-child(even)]:text-right">
                <div>
                    <dt className={label}>Status</dt>
                    <dd>
                        <ToneBadge style={CONSENT_STATE[event.status]} />
                    </dd>
                </div>
                <div>
                    <dt className={label}>Method</dt>
                    <dd className={value}>{CONSENT_METHODS[event.method]}</dd>
                </div>
                <div>
                    <dt className={label}>Requested/Signed by</dt>
                    <dd className={value}>{`${fullName(patient)} (Self)`}</dd>
                </div>
                <div>
                    <dt className={label}>Processed by</dt>
                    <dd className={value}>{event.processedBy}</dd>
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
    event,
    patient,
    onSave,
}: {
    event: PatientConsentEvent;
    patient: Patient;
    onSave: (event: PatientConsentEvent, reason: string) => Promise<void>;
}) {
    const { formik, filled } = useWithdrawConsentController({
        onSave: reason => onSave(event, reason),
    });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Confirm Withdrawal"
            blocked={filled ? null : FILL_FIRST}
        >
            <div className="bg-muted rounded-md p-4">
                <ConsentEvent event={event} patient={patient} />
            </div>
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
