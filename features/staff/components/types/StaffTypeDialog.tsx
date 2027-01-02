"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { MaybeSaved } from "@/features/finance/components/FinanceKit";
import { refusedBy } from "@/features/finance/lib/act";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { staffApi } from "@/features/staff/api/staffApi";
import {
    askAgain,
    showType,
    staffMutations,
} from "@/features/staff/api/staffQueries";
import { FormAlert } from "@/features/staff/components/StaffBits";
import { CompetenciesField } from "@/features/staff/components/types/CompetenciesField";
import { useStaffTypeController } from "@/features/staff/hooks/useStaffTypeController";
import { messagesOf, STAFF_TYPE_REFUSALS } from "@/features/staff/lib/refusals";
import { sameType } from "@/features/staff/lib/staffRecords";
import { STAFF_LIMITS } from "@/features/staff/rules";
import type { StaffType, StaffTypeInput } from "@/features/staff/types";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

const WIDE = "max-h-[90dvh] overflow-y-auto sm:max-w-[614px]";
const DESCRIPTION =
    "Name the staff category, link the pay bands it allows, and list the competencies it requires.";
const REFUSALS = messagesOf(STAFF_TYPE_REFUSALS);

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

/** Create Staff Type (spec 0012 AC-24). */
export function CreateStaffTypeDialog({ open, onOpenChange }: DialogProps) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Create Staff Type"
            description={DESCRIPTION}
            className={WIDE}
        >
            <CreateForm onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function CreateForm({ onDone }: { onDone: () => void }) {
    const queryClient = useQueryClient();
    const creating = useMutation(staffMutations.createType(queryClient));
    const [lost, setLost] = React.useState(false);
    const save = async (input: StaffTypeInput) => {
        setLost(false);
        const result = await sendOnce(
            () => refusedBy(REFUSALS, () => creating.mutateAsync(input)),
            () => askAgain(queryClient),
            { onLost: () => setLost(true) },
        );
        if (result === "saved") {
            notify.success(
                "Staff type created",
                `${input.name} can now be chosen for staff.`,
            );
            onDone();
        }
        return result;
    };
    return (
        <StaffTypeForm submitLabel="Create Staff Type" onSave={save}>
            {lost && <MaybeSaved what="This staff type" href="/staff/types" />}
        </StaffTypeForm>
    );
}

/** Edit Staff Type. Asks first when someone else changed it (AC-6). */
export function EditStaffTypeDialog({
    open,
    onOpenChange,
    type,
}: DialogProps & { type: StaffType }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Edit Staff Type"
            description={DESCRIPTION}
            className={WIDE}
        >
            <EditForm now={type} onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function EditForm({ now, onDone }: { now: StaffType; onDone: () => void }) {
    const { id } = now;
    const queryClient = useQueryClient();
    const clash = useClash();
    const updating = useMutation(staffMutations.updateType(queryClient, id));
    // What the form opened with. A refresh never replaces what was typed.
    const [opened, setOpened] = React.useState({ type: now, version: 0 });

    const save = async (input: StaffTypeInput): Promise<SaveResult> => {
        const newest = await checkClash({
            read: () => staffApi.type(id),
            found: latest => {
                if (latest.status === "ARCHIVED") return "reload";
                return sameType(latest, opened.type) ? "none" : "ask";
            },
            ask: clash.ask,
            reload: latest => {
                void showType(queryClient, id, latest);
                // An archived type has no form to go back to.
                if (latest.status === "ARCHIVED") onDone();
                else
                    setOpened(({ version }) => ({
                        type: latest,
                        version: version + 1,
                    }));
            },
        });
        if (!newest) return "kept";
        const result = await sendOnce(
            () => refusedBy(REFUSALS, () => updating.mutateAsync(input)),
            () => askAgain(queryClient),
        );
        if (result === "saved") {
            notify.success("Staff type updated", `${input.name} is saved.`);
            onDone();
        }
        return result;
    };
    return (
        <>
            <StaffTypeForm
                key={opened.version}
                opened={opened.type}
                submitLabel="Save Changes"
                onSave={save}
            />
            <ClashDialog {...clash.dialog} />
        </>
    );
}

function StaffTypeForm({
    opened,
    submitLabel,
    onSave,
    children,
}: {
    opened?: StaffType;
    submitLabel: string;
    onSave: (input: StaffTypeInput) => Promise<SaveResult>;
    children?: React.ReactNode;
}) {
    const form = useStaffTypeController({ opened, onSave });
    const { formik, bands } = form;
    return (
        <DialogForm formik={formik} submitLabel={submitLabel} blocked={null}>
            {children}
            <FormAlert>{form.formError}</FormAlert>
            <TextField
                label="Staff Type Name"
                placeholder="e.g. Senior Carer"
                required
                autoComplete="off"
                maxLength={STAFF_LIMITS.typeName}
                field={formik.getFieldProps("name")}
                meta={formik.getFieldMeta("name")}
            />
            <TextareaField
                label="Description"
                placeholder="Describe what this staff type does"
                rows={3}
                maxLength={STAFF_LIMITS.typeDescription}
                field={formik.getFieldProps("description")}
                meta={formik.getFieldMeta("description")}
            />
            <CheckboxGroupField
                label="Linked Pay Bands"
                required
                columns={2}
                hint={bands.hint}
                options={bands.options}
                field={formik.getFieldProps("payBandIds")}
                meta={formik.getFieldMeta("payBandIds")}
                helpers={formik.getFieldHelpers("payBandIds")}
            />
            <CompetenciesField form={form} />
        </DialogForm>
    );
}
