"use client";

import * as React from "react";
import { CheckIcon, XIcon } from "lucide-react";

import { TextareaField } from "@/components/form/textarea-field";
import { Button } from "@/components/ui/button";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import {
    DetailColumns,
    OUTLINE,
    PatientAction,
    PersonLine,
    ToneBadge,
    useActor,
} from "@/features/patients/components/PatientBits";
import { useDeclineRequestController } from "@/features/patients/hooks/useDeclineRequestController";
import { NOTE_MAX } from "@/features/patients/hooks/useHealthRecordController";
import {
    listText,
    REQUEST_STATUS,
    VISIT_FREQUENCY,
    WEEKDAYS,
} from "@/features/patients/patientLabels";
import { changePatientStub } from "@/features/patients/stubs/patients";
import type { CareRequest, Patient } from "@/features/patients/types";
import {
    DetailCard,
    Details,
} from "@/features/training/components/TrainingBits";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

/**
 * The care a patient or their family asked for in the app, to approve or
 * decline (Figma nodes 4676:101978 and 4676:112225). The page shows this tab
 * only when there is a request.
 */
export function CareRequestTab({ patient }: { patient: Patient }) {
    return patient.careRequest ? (
        <Request patient={patient} request={patient.careRequest} />
    ) : null;
}

function Request({
    patient,
    request,
}: {
    patient: Patient;
    request: CareRequest;
}) {
    const actor = useActor();
    const [approving, setApproving] = React.useState(false);
    const [declining, setDeclining] = React.useState(false);
    const detailRef = React.useRef<HTMLDivElement>(null);

    const decide = (status: "APPROVED" | "DECLINED", reason: string | null) =>
        changePatientStub(patient.id, p => ({
            ...p,
            careRequest: p.careRequest && {
                ...p.careRequest,
                status,
                reason,
                decidedAt: new Date().toISOString(),
                decidedBy: actor,
            },
        })); // STUB: becomes the approve and decline care request mutations

    const approve = async () => {
        setApproving(true);
        await decide("APPROVED", null);
        setApproving(false);
        // The button is gone now, so the focus goes to its card.
        detailRef.current?.focus();
        notify.success(
            "Care request approved",
            patient.assessment
                ? "The care request has been approved. You can now proceed with creating the patient's care plan."
                : "The care request has been approved. You can create the patient's care plan once the assessment is complete.",
        );
    };
    const decline = async (reason: string) => {
        await decide("DECLINED", reason);
        setDeclining(false);
        notify.success(
            "Care request declined",
            "The care request has been declined, and the patient or their family member will be notified.",
        );
    };

    const schedule = [
        ["Frequency", VISIT_FREQUENCY[request.frequency]],
        ["Days", request.days.map(day => WEEKDAYS[day]).join(", ") || "–"],
        ["Time Range", `${request.startTime} – ${request.endTime}`],
    ];

    return (
        <>
            <DetailColumns
                main={
                    <>
                        <DetailCard
                            title="Care request"
                            badge={
                                <ToneBadge
                                    style={REQUEST_STATUS[request.status]}
                                />
                            }
                        >
                            <Details
                                columns={2}
                                items={[
                                    {
                                        label: "Care type",
                                        value: request.careType,
                                        wide: true,
                                    },
                                    {
                                        label: "Care needs",
                                        value: listText(request.needs),
                                        wide: true,
                                    },
                                ]}
                            />
                        </DetailCard>
                        <DetailCard title="Preferred schedule">
                            <dl className="flex flex-col">
                                {schedule.map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="flex items-center justify-between gap-6 py-3 leading-[normal]"
                                    >
                                        <dt className="text-muted-foreground text-sm leading-[normal]">
                                            {label}
                                        </dt>
                                        <dd className="text-foreground text-right text-base leading-[normal] font-medium">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </DetailCard>
                    </>
                }
                side={
                    <div ref={detailRef} tabIndex={-1} className="outline-none">
                        <DetailCard title="Care request detail">
                            <Details
                                columns={2}
                                items={[
                                    {
                                        label: "Submitted on",
                                        value: formatDateTime(
                                            request.submittedAt,
                                        ),
                                        wide: true,
                                    },
                                    {
                                        label: "Submitted by",
                                        value: request.submittedBy,
                                        wide: true,
                                    },
                                    ...decision(request),
                                ]}
                            />
                            {request.status === "PENDING" && (
                                <PatientAction patient={patient}>
                                    <div className="flex justify-end gap-4">
                                        <Button
                                            variant="destructive-outline"
                                            size="sm"
                                            className="gap-2 font-semibold"
                                            disabled={approving}
                                            onClick={() => setDeclining(true)}
                                        >
                                            <XIcon
                                                aria-hidden="true"
                                                className="size-5"
                                            />
                                            Decline
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            className={cn(OUTLINE, "gap-2")}
                                            loading={approving}
                                            onClick={approve}
                                        >
                                            <CheckIcon
                                                data-icon="inline-start"
                                                aria-hidden="true"
                                                className="size-5"
                                            />
                                            Approve
                                        </Button>
                                    </div>
                                </PatientAction>
                            )}
                        </DetailCard>
                    </div>
                }
            />
            <FormDialog
                open={declining}
                onOpenChange={setDeclining}
                title="Decline Care Request"
                description="The patient or their family member will be notified that the request has been declined. Please provide a reason for declining."
                returnFocusTo={detailRef}
            >
                <DeclineFields onSave={decline} />
            </FormDialog>
        </>
    );
}

/** Who settled the request, when, and why. Not drawn in the Figma. */
function decision({ status, decidedAt, decidedBy, reason }: CareRequest) {
    if (!decidedAt || !decidedBy) return [];
    const word = REQUEST_STATUS[status].label;
    return [
        { label: `${word} on`, value: formatDateTime(decidedAt), wide: true },
        {
            label: `${word} by`,
            value: <PersonLine person={decidedBy} />,
            wide: true,
        },
        ...(reason
            ? [{ label: "Reason for declining", value: reason, wide: true }]
            : []),
    ];
}

function DeclineFields({
    onSave,
}: {
    onSave: (reason: string) => Promise<void>;
}) {
    const { formik, filled } = useDeclineRequestController({ onSave });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Decline Request"
            blocked={filled ? null : FILL_FIRST}
        >
            <TextareaField
                label="Reason for Declining"
                placeholder="Enter the reason for declining this request"
                maxLength={NOTE_MAX}
                rows={3}
                className={cn(
                    DIALOG_FIELD,
                    "**:data-[slot=textarea]:min-h-21.5",
                )}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
            />
        </DialogForm>
    );
}
