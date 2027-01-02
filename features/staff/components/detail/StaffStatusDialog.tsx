"use client";

import { CheckboxField } from "@/components/form/checkbox-field";
import { DateField } from "@/components/form/date-field";
import { SelectField } from "@/components/form/select-field";
import { TextareaField } from "@/components/form/textarea-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Alert } from "@/components/ui/alert";
import { TextLink } from "@/features/clinical/components/ClinicalBits";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { Can } from "@/features/permissions/components/Can";
import {
    todayInLagos,
    useStaffStatusController,
} from "@/features/staff/hooks/useStaffStatusController";
import { ACTIVE_VISIT } from "@/features/staff/lib/refusals";
import { staffName, visitsPath } from "@/features/staff/lib/staffRecords";
import {
    DEACTIVATION_REASONS,
    STAFF_LIMITS,
    SUSPENSION_REASONS,
} from "@/features/staff/rules";
import type { StaffDetail, StaffStatusInput } from "@/features/staff/types";
import { formatDate } from "@/lib/format";
import type { SaveResult } from "@/lib/saving";

const COPY = {
    suspend: {
        title: "Suspend Staff",
        description:
            "They cannot sign in while they are suspended. Their records stay available, and you can reinstate them later.",
        reasonLabel: "Reason for Suspension",
        submit: "Suspend Staff",
        reasons: SUSPENSION_REASONS,
    },
    deactivate: {
        title: "Deactivate Staff",
        description:
            "They can no longer sign in or work, and this cannot be undone. Their records stay available.",
        reasonLabel: "Reason for Deactivation",
        submit: "Deactivate Staff",
        reasons: DEACTIVATION_REASONS,
    },
} as const;

type Props = {
    action: keyof typeof COPY;
    person: StaffDetail;
    onSave: (input: StaffStatusInput) => Promise<SaveResult>;
};

/**
 * Suspend Staff and Deactivate Staff (spec 0012 AC-14 to AC-17). Deactivating
 * has a second step. A refusal keeps the form as it was typed.
 */
export function StaffStatusDialog({
    open,
    onOpenChange,
    returnFocusTo,
    ...form
}: Props & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const { title, description } = COPY[form.action];
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            returnFocusTo={returnFocusTo}
            className="max-h-[90dvh] overflow-y-auto"
        >
            <StatusForm {...form} />
        </FormDialog>
    );
}

function StatusForm({ action, person, onSave }: Props) {
    const copy = COPY[action];
    const { formik, refused, waiting, stepBack, confirm } =
        useStaffStatusController({
            confirmFirst: action === "deactivate",
            onSave,
        });
    const name = staffName(person.staff);
    const later =
        waiting?.effectiveOn && waiting.effectiveOn > todayInLagos()
            ? ` on ${formatDate(waiting.effectiveOn)}`
            : " today";
    return (
        <>
            <DialogForm
                formik={formik}
                submitLabel={copy.submit}
                destructive
                blocked={null}
            >
                {refused && (
                    <Alert tone="danger" title={`${name} was not changed`}>
                        {refused}{" "}
                        {refused === ACTIVE_VISIT.ACTIVE_VISIT && (
                            <Can permission="VISITS_OPERATIONS.read">
                                <TextLink href={visitsPath(person.staff.id)}>
                                    See their visits
                                </TextLink>
                            </Can>
                        )}
                    </Alert>
                )}
                <SelectField
                    label={copy.reasonLabel}
                    placeholder="Select a reason"
                    required
                    options={copy.reasons.map(reason => ({
                        value: reason,
                        label: reason,
                    }))}
                    field={formik.getFieldProps("reason")}
                    meta={formik.getFieldMeta("reason")}
                    helpers={formik.getFieldHelpers("reason")}
                />
                <TextareaField
                    label="Additional Details"
                    placeholder="Add any details the team should know"
                    required={formik.values.reason === "Other"}
                    rows={3}
                    maxLength={STAFF_LIMITS.statusDetails}
                    field={formik.getFieldProps("details")}
                    meta={formik.getFieldMeta("details")}
                />
                <DateField
                    label="Effective Date"
                    required
                    minDate={todayInLagos()}
                    field={formik.getFieldProps("effectiveOn")}
                    meta={formik.getFieldMeta("effectiveOn")}
                    helpers={formik.getFieldHelpers("effectiveOn")}
                />
                <CheckboxField
                    label="Email the staff member"
                    field={formik.getFieldProps({
                        name: "notifyStaff",
                        type: "checkbox",
                    })}
                    meta={formik.getFieldMeta("notifyStaff")}
                />
            </DialogForm>
            <ConfirmDialog
                open={waiting !== null}
                onOpenChange={next => !next && stepBack()}
                tone="danger"
                title={`Deactivate ${name}?`}
                description={`${name} will be deactivated${later}. This is permanent: once it takes effect, they cannot be reinstated.`}
                confirmLabel="Yes, Deactivate"
                onConfirm={confirm}
            />
        </>
    );
}
