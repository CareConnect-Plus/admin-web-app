"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DateField } from "@/components/form/date-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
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
    showStaff,
    staffMutations,
} from "@/features/staff/api/staffQueries";
import { FormAlert } from "@/features/staff/components/StaffBits";
import { useStaffFormController } from "@/features/staff/hooks/useStaffFormController";
import { messagesOf, STAFF_REFUSALS } from "@/features/staff/lib/refusals";
import { roleLabel, sameStaff } from "@/features/staff/lib/staffRecords";
import { ROLE_LABEL, STAFF_LIMITS } from "@/features/staff/rules";
import {
    STAFF_ROLES,
    type Invitation,
    type StaffDetail,
    type StaffInput,
} from "@/features/staff/types";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

const WIDE = "max-h-[90dvh] overflow-y-auto sm:max-w-[614px]";
const ROLE_OPTIONS = STAFF_ROLES.map(role => ({
    value: role as string,
    label: ROLE_LABEL[role],
}));
const REFUSALS = messagesOf(STAFF_REFUSALS);

/** Add Staff (spec 0012 AC-8 to AC-10). */
export function AddStaffDialog({
    open,
    onOpenChange,
    onNotEmailed,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** They were added, but no invitation email went out. */
    onNotEmailed: (name: string, invitation: Invitation) => void;
}) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Add Staff"
            description="Add a carer or supervisor. They get an email with a link to set their password."
            className={WIDE}
        >
            <AddForm
                onDone={() => onOpenChange(false)}
                onNotEmailed={onNotEmailed}
            />
        </FormDialog>
    );
}

function AddForm({
    onDone,
    onNotEmailed,
}: {
    onDone: () => void;
    onNotEmailed: (name: string, invitation: Invitation) => void;
}) {
    const queryClient = useQueryClient();
    const adding = useMutation(staffMutations.create(queryClient));
    const [lost, setLost] = React.useState(false);

    const save = async (input: StaffInput) => {
        setLost(false);
        let invitation: Invitation | undefined;
        const result = await sendOnce(
            async () => {
                invitation = await refusedBy(REFUSALS, () =>
                    adding.mutateAsync(input),
                );
            },
            () => askAgain(queryClient),
            { onLost: () => setLost(true) },
        );
        if (result === "saved" && invitation) {
            if (invitation.emailSent)
                notify.success(
                    "Staff added",
                    `An invitation was sent to ${input.email}.`,
                );
            else onNotEmailed(input.fullName, invitation);
            onDone();
        }
        return result;
    };

    return (
        <StaffForm submitLabel="Add Staff" onSave={save}>
            {lost && <MaybeSaved what="This person" href="/staff" />}
        </StaffForm>
    );
}

/** Edit Staff. Asks first when someone else changed them (AC-6, AC-11). */
export function EditStaffDialog({
    open,
    onOpenChange,
    person,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    person: StaffDetail;
}) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Edit Staff"
            description="Update this person’s name and employment details."
            className={WIDE}
        >
            <EditForm now={person} onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function EditForm({ now, onDone }: { now: StaffDetail; onDone: () => void }) {
    const { id } = now.staff;
    const queryClient = useQueryClient();
    const clash = useClash();
    const updating = useMutation(staffMutations.update(queryClient, id));
    // What the form opened with. A refresh never replaces what was typed.
    const [opened, setOpened] = React.useState({ person: now, version: 0 });

    const save = async (input: StaffInput): Promise<SaveResult> => {
        const gone = (latest: StaffDetail) =>
            latest.staff.status === "DEACTIVATED";
        const newest = await checkClash({
            read: () => staffApi.detail(id),
            found: latest => {
                if (gone(latest)) return "reload";
                return sameStaff(latest, opened.person) ? "none" : "ask";
            },
            ask: clash.ask,
            reload: latest => {
                void showStaff(queryClient, id, latest);
                // A deactivated person has no form to go back to.
                if (gone(latest)) onDone();
                else
                    setOpened(({ version }) => ({
                        person: latest,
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
            notify.success(
                "Staff details updated",
                `${input.fullName}’s profile is saved.`,
            );
            onDone();
        }
        return result;
    };

    return (
        <>
            <StaffForm
                key={opened.version}
                opened={opened.person}
                submitLabel="Save Changes"
                onSave={save}
            />
            <ClashDialog {...clash.dialog} />
        </>
    );
}

function StaffForm({
    opened,
    submitLabel,
    onSave,
    children,
}: {
    opened?: StaffDetail;
    submitLabel: string;
    onSave: (input: StaffInput) => Promise<SaveResult>;
    children?: React.ReactNode;
}) {
    const form = useStaffFormController({ opened, onSave });
    const { formik, types, bands, supervisors } = form;
    const locked = opened
        ? "This cannot change after someone is added."
        : undefined;
    const savedRole = opened?.staff.role;
    return (
        <DialogForm
            formik={formik}
            submitLabel={submitLabel}
            blocked={form.checkingBands ? "Loading the pay bands" : null}
        >
            {children}
            <FormAlert>{form.formError}</FormAlert>
            <TextField
                label="Full Name"
                placeholder="Enter full name"
                required
                autoComplete="off"
                maxLength={STAFF_LIMITS.fullName}
                field={formik.getFieldProps("fullName")}
                meta={formik.getFieldMeta("fullName")}
            />
            <TextField
                label="Email Address"
                type="email"
                placeholder="Enter email address"
                required={!opened}
                disabled={Boolean(opened)}
                hint={locked}
                autoComplete="off"
                field={formik.getFieldProps("email")}
                meta={formik.getFieldMeta("email")}
            />
            <SelectField
                label="Role"
                placeholder="Select role"
                required={!opened}
                disabled={Boolean(opened)}
                hint={locked}
                options={
                    savedRole
                        ? [{ value: savedRole, label: roleLabel(savedRole) }]
                        : ROLE_OPTIONS
                }
                field={formik.getFieldProps("role")}
                meta={formik.getFieldMeta("role")}
                helpers={formik.getFieldHelpers("role")}
            />
            <div className="grid items-start gap-4 sm:grid-cols-2">
                <SelectField
                    label="Staff Type"
                    placeholder="Select staff type"
                    required
                    hint={types.hint}
                    options={types.options}
                    field={formik.getFieldProps("staffTypeId")}
                    meta={formik.getFieldMeta("staffTypeId")}
                    helpers={formik.getFieldHelpers("staffTypeId")}
                />
                <SelectField
                    label="Pay Band"
                    placeholder="Select pay band"
                    required
                    hint={bands.hint}
                    disabled={bands.options.length === 0}
                    options={bands.options}
                    field={formik.getFieldProps("payBandId")}
                    meta={formik.getFieldMeta("payBandId")}
                    helpers={formik.getFieldHelpers("payBandId")}
                />
                <DateField
                    label="Employment Start Date"
                    placeholder="Select date"
                    required
                    field={formik.getFieldProps("startDate")}
                    meta={formik.getFieldMeta("startDate")}
                    helpers={formik.getFieldHelpers("startDate")}
                />
                {form.showSupervisor && (
                    <SelectField
                        label="Supervisor"
                        hint={supervisors.hint}
                        options={supervisors.options}
                        field={formik.getFieldProps("supervisorId")}
                        meta={formik.getFieldMeta("supervisorId")}
                        helpers={formik.getFieldHelpers("supervisorId")}
                    />
                )}
            </div>
        </DialogForm>
    );
}
