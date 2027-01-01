"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TriangleAlertIcon } from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { SelectField } from "@/components/form/select-field";
import { TextareaField } from "@/components/form/textarea-field";
import { BlockingDialog, ConfirmDialog } from "@/components/patterns/dialogs";
import { patientsMutations } from "@/features/patients/api/patientsQueries";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { useDischargeController } from "@/features/patients/hooks/useDischargeController";
import { NOTE_MAX } from "@/features/patients/hooks/useHealthRecordController";
import {
    DISCHARGE_REASONS,
    optionsOf,
} from "@/features/patients/patientLabels";
import type { DischargeInput, PatientDetail } from "@/features/patients/types";
import { toApiClientError } from "@/lib/api/errors";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

/** These boxes are 48px high, 4px more than the other dialogs. */
const FIELD = cn(
    DIALOG_FIELD,
    "**:data-[slot=select-trigger]:h-12 **:data-[slot=popover-trigger]:h-12",
);

/**
 * Discharge a patient: the details, then a last check (Figma nodes 4458:51555,
 * 51575 and 51723). The server refuses
 * while a visit is in progress (4458:51739).
 */
export function DischargeFlow({
    patient,
    open,
    onOpenChange,
    returnFocusTo,
}: {
    patient: PatientDetail;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const [details, setDetails] = React.useState<DischargeInput | null>(null);
    const [confirming, setConfirming] = React.useState(false);
    const [visiting, setVisiting] = React.useState(false);
    const queryClient = useQueryClient();
    const mutation = useMutation(
        patientsMutations.discharge(queryClient, patient.id),
    );

    const discharge = async () => {
        if (!details) return;
        try {
            await mutation.mutateAsync(details);
        } catch (thrown) {
            const error = toApiClientError(thrown);
            if (error.code === "ACTIVE_VISIT") {
                // The confirmation closes, and this takes its place.
                setVisiting(true);
                return;
            }
            if (error.code !== "SESSION_ENDED")
                notify.error("Patient not discharged", error.message);
            throw error;
        }
        notify.success(
            "Patient discharged",
            "The patient has been successfully discharged. Their care cycle is now closed, and historical records have been archived.",
        );
    };

    return (
        <>
            <BlockingDialog
                open={visiting}
                onOpenChange={setVisiting}
                icon={TriangleAlertIcon}
                title="Active Visit Detected"
                description="This patient has an ongoing visit. Complete or cancel the visit before proceeding with discharge."
                nextStep={{ label: "View Visits", href: "/visits" }}
                returnFocusTo={returnFocusTo}
            />
            <FormDialog
                open={open}
                onOpenChange={next => {
                    onOpenChange(next);
                    if (!next) setDetails(null);
                }}
                title="Discharge Patient"
                description="Complete the details below to formally close this patient's current care cycle."
                returnFocusTo={returnFocusTo}
                keepFocus={confirming}
            >
                <DischargeFields
                    minDate={
                        patient.registeredAt
                            ? toIsoDate(patient.registeredAt)
                            : "1900-01-01"
                    }
                    onContinue={next => {
                        setDetails(next);
                        onOpenChange(false);
                        setConfirming(true);
                    }}
                />
            </FormDialog>
            <ConfirmDialog
                open={confirming}
                onOpenChange={setConfirming}
                tone="danger"
                title="Confirm patient discharge"
                description="Are you sure you want to discharge this patient? This will close their current care cycle, prevent new visits from being scheduled and revoke family app access. Historical records will be retained according to the platform's data retention policy."
                confirmLabel="Yes, Discharge Patient"
                onConfirm={discharge}
                returnFocusTo={returnFocusTo}
            />
        </>
    );
}

function DischargeFields({
    minDate,
    onContinue,
}: {
    minDate: string;
    onContinue: (discharge: DischargeInput) => void;
}) {
    const { formik, filled } = useDischargeController({ minDate, onContinue });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Discharge Patient"
            destructive
            blocked={filled ? null : FILL_FIRST}
        >
            <SelectField
                label="Discharge Reason"
                placeholder="Select reason"
                options={optionsOf(DISCHARGE_REASONS)}
                className={FIELD}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
                helpers={formik.getFieldHelpers("reason")}
            />
            <DateField
                label="Discharge Date"
                placeholder="Select date"
                minDate={minDate}
                maxDate={toIsoDate(new Date())}
                opensOn="max"
                className={FIELD}
                field={formik.getFieldProps("date")}
                meta={formik.getFieldMeta("date")}
                helpers={formik.getFieldHelpers("date")}
            />
            <TextareaField
                label="Discharge Summary Note"
                placeholder="Enter a summary of the patient care, discharge outcome and any relevant information"
                maxLength={NOTE_MAX}
                rows={3}
                className={cn(FIELD, "**:data-[slot=textarea]:min-h-21.5")}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </DialogForm>
    );
}
