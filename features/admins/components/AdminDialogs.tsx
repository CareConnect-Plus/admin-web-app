"use client";

import type * as React from "react";
import type { FormikProps } from "formik";

import { CheckboxField } from "@/components/form/checkbox-field";
import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { useDialogAction } from "@/components/patterns/dialogs/action-dialog";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    EMPTY_ADMIN_FORM,
    useAdminFormController,
    type AdminFormInput,
    type AdminFormValues,
} from "@/features/admins/hooks/useAdminFormController";
import type { RoleChoices } from "@/features/admins/hooks/useAdminRoles";
import { useAdminStatusController } from "@/features/admins/hooks/useAdminStatusController";
import {
    ADMIN_STATUS_DETAILS_MAX,
    DEACTIVATION_REASONS,
    scheduledWord,
    SUSPENSION_REASONS,
} from "@/features/admins/rules";
import type {
    AdminStatusReason,
    ScheduledStatus,
} from "@/features/admins/types";
import type { Portal } from "@/lib/api/types";
import { formatDate, toIsoDate } from "@/lib/format";
import type { SaveResult } from "@/lib/saving";
import { cn } from "@/lib/utils";

/** This Figma draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>input]:h-12 [&>input]:rounded-sm [&>input]:px-2.75 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 [&>button_svg]:size-5 [&>textarea]:rounded-sm [&>textarea]:px-2.75 [&>textarea]:py-1.75 [&>textarea]:leading-4.5";

type AdminDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Takes focus on close when the button that opened this is gone. */
    returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/**
 * The Figma admin modal: title and supporting line, the form, then Cancel and
 * the action as equal buttons. The action is greyed out, and says why, until
 * the form is filled in. Nothing closes it while the action runs.
 */
function AdminDialog<Values extends object>({
    open,
    onOpenChange,
    returnFocusTo,
    wide = false,
    title,
    description,
    formik,
    isLoading,
    actionLabel,
    destructive = false,
    blockedReason,
    error,
    children,
    after,
}: AdminDialogProps & {
    /** 614px with 48px buttons (Add Admin), instead of 400px with 44px ones. */
    wide?: boolean;
    title: string;
    description: string;
    formik: FormikProps<Values>;
    isLoading: boolean;
    actionLabel: string;
    destructive?: boolean;
    blockedReason: string | null;
    /** Why the save was refused, when no single field owns it. */
    error: string | null;
    children: React.ReactNode;
    /** A dialog that opens over this one. */
    after?: React.ReactNode;
}) {
    const { finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });
    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };
    const buttonClass = cn("font-semibold", wide && "h-12");
    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            variant={destructive ? "destructive" : "primary"}
            className={buttonClass}
        >
            {actionLabel}
        </SubmitButton>
    );

    return (
        <Dialog open={open} onOpenChange={change}>
            <DialogContent
                finalFocus={finalFocus}
                className={cn(
                    "gap-6 [&>[data-slot=dialog-close]_svg]:size-6",
                    wide && "sm:max-w-[614px]",
                )}
            >
                <DialogHeader className="gap-0.5 pr-0">
                    <DialogTitle
                        className={cn(
                            "pr-10 leading-[normal]",
                            wide ? "text-xl leading-[normal]" : "font-bold",
                        )}
                    >
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className={wide ? "gap-6" : "gap-4"}>
                    {error && <Alert tone="danger">{error}</Alert>}
                    {children}
                    <DialogFooter
                        className={cn(
                            "grid grid-cols-2 sm:grid",
                            wide ? "pt-8" : "pt-10",
                        )}
                    >
                        <Button
                            variant="secondary"
                            size="lg"
                            className={buttonClass}
                            disabled={isLoading}
                            onClick={() => change(false)}
                        >
                            Cancel
                        </Button>
                        {blockedReason ? (
                            <DisabledReason reason={blockedReason}>
                                {submit}
                            </DisabledReason>
                        ) : (
                            submit
                        )}
                    </DialogFooter>
                </Form>
                {after}
            </DialogContent>
        </Dialog>
    );
}

/** What Add Admin says on each portal, as each Figma words it. */
const ADD_COPY: Record<
    Portal,
    {
        description: string;
        namePlaceholder: string;
        rolePlaceholder: string;
        action: string;
        editDescription: string;
        /** Why Save Changes waits while nothing has changed. */
        unchanged: string;
    }
> = {
    PLATFORM: {
        description:
            "Add a new Super Admin account and assign a role to manage access to the CareConnect platform.",
        namePlaceholder: "Enter staff full name",
        rolePlaceholder: "Select staff role",
        action: "Send Invite",
        editDescription:
            "Change this admin’s name, or the role that decides what they can access on the CareConnect platform.",
        unchanged: "Change the name or the role first",
    },
    TENANT: {
        description:
            "Add an admin to your organization, manage their profiles, and send an invitation link to access the platform",
        namePlaceholder: "Enter full name",
        rolePlaceholder: "Select role",
        action: "Add Admin",
        editDescription:
            "Change the role that decides what this admin can access on the CareConnect platform.",
        unchanged: "Choose a different role first",
    },
};

/**
 * Add Admin (platform Figma nodes 4604:140702 and 4604:140729, tenant
 * 4458:42178 and 4458:42205). With `admin` it is Edit Admin, which the Figma
 * does not draw. The email never changes, and the tenant contract lets only the
 * role change. Closes once `onSave` has saved.
 */
export function AdminFormDialog({
    portal,
    roles,
    admin,
    takenEmails = [],
    onSave,
    after,
    ...dialog
}: AdminDialogProps & {
    portal: Portal;
    roles: RoleChoices;
    /** The admin as they were when the form opened. */
    admin?: AdminFormValues & { roleName: string | null };
    takenEmails?: readonly string[];
    onSave: (input: AdminFormInput) => Promise<SaveResult>;
    after?: React.ReactNode;
}) {
    const copy = ADD_COPY[portal];
    const saved = admin && {
        fullName: admin.fullName,
        email: admin.email,
        roleId: admin.roleId,
    };
    const { formik, formError, isLoading } = useAdminFormController({
        initialValues: saved ?? EMPTY_ADMIN_FORM,
        takenEmails,
        onSave: async input => {
            const result = await onSave(input);
            if (result === "saved") {
                dialog.onOpenChange(false);
                formik.resetForm();
            }
            return result;
        },
    });
    const { fullName, email, roleId } = formik.values;
    const filled = Boolean(fullName.trim() && email.trim() && roleId);
    const unchanged =
        roleId === admin?.roleId && fullName.trim() === admin?.fullName.trim();
    const options = roles.active.map(({ id, name }) => ({
        value: id,
        label: name,
    }));
    // The role they hold stays on offer, even when it is no longer active.
    if (admin?.roleId && !options.some(({ value }) => value === admin.roleId))
        options.push({
            value: admin.roleId,
            label: admin.roleName ?? "Current role",
        });

    return (
        <AdminDialog
            {...dialog}
            wide
            title={admin ? "Edit Admin" : "Add Admin"}
            description={admin ? copy.editDescription : copy.description}
            formik={formik}
            isLoading={isLoading}
            actionLabel={admin ? "Save Changes" : copy.action}
            blockedReason={
                admin
                    ? unchanged
                        ? copy.unchanged
                        : null
                    : filled
                      ? null
                      : "Fill in every field first"
            }
            error={formError}
            after={after}
        >
            <TextField
                label="Fullname"
                placeholder={copy.namePlaceholder}
                autoComplete="off"
                disabled={Boolean(admin) && portal === "TENANT"}
                className={FIELD_CLASS}
                field={formik.getFieldProps("fullName")}
                meta={formik.getFieldMeta("fullName")}
            />
            <TextField
                label="Email Address"
                type="email"
                placeholder="Enter email address"
                autoComplete="off"
                disabled={Boolean(admin)}
                className={FIELD_CLASS}
                field={formik.getFieldProps("email")}
                meta={formik.getFieldMeta("email")}
            />
            <SelectField
                label="Role"
                placeholder={copy.rolePlaceholder}
                hint={roles.hint}
                options={options}
                className={FIELD_CLASS}
                field={formik.getFieldProps("roleId")}
                meta={formik.getFieldMeta("roleId")}
                helpers={formik.getFieldHelpers("roleId")}
            />
        </AdminDialog>
    );
}

const STATUS_COPY = {
    suspend: {
        title: "Suspend Admin",
        description:
            "This will temporarily restrict the admin’s access to the CareConnect platform.",
        reasonLabel: "Reason for Suspension",
        notify: "Notify admin about this suspension",
        reasons: SUSPENSION_REASONS,
    },
    deactivate: {
        title: "Deactivate Admin",
        description:
            "This will permanently revoke the admin’s access to the CareConnect platform.",
        reasonLabel: "Reason for Deactivation",
        notify: "Notify admin about this deactivation",
        reasons: DEACTIVATION_REASONS,
    },
} as const;

/**
 * Suspend Admin (Figma nodes 4604:140427 and 4604:140479) and Deactivate
 * Admin (4604:140453 and 4604:140505), the same on the tenant portal
 * (4642:173621 to 4642:173699). Closes once `onSave` has saved.
 */
export function AdminStatusDialog({
    action,
    scheduled,
    onSave,
    ...dialog
}: AdminDialogProps & {
    action: keyof typeof STATUS_COPY;
    /** A change already waiting, which a new one replaces. */
    scheduled: ScheduledStatus | null;
    onSave: (input: AdminStatusReason) => Promise<SaveResult>;
}) {
    const copy = STATUS_COPY[action];
    const { formik, refused, isLoading } = useAdminStatusController({
        onSave: async input => {
            const result = await onSave(input);
            if (result === "saved") {
                dialog.onOpenChange(false);
                formik.resetForm();
            }
            return result;
        },
    });
    const { reason, effectiveDate } = formik.values;

    return (
        <AdminDialog
            {...dialog}
            title={copy.title}
            description={copy.description}
            formik={formik}
            isLoading={isLoading}
            actionLabel={copy.title}
            destructive
            blockedReason={
                reason && effectiveDate
                    ? null
                    : "Choose a reason and an effective date first"
            }
            error={refused}
        >
            {scheduled && (
                <Alert tone="warning">
                    {`Scheduling this replaces the ${scheduledWord(scheduled.status).toLowerCase()} planned${scheduled.effectiveDate ? ` for ${formatDate(scheduled.effectiveDate)}` : ""}.`}
                </Alert>
            )}
            <SelectField
                label={copy.reasonLabel}
                placeholder="Select reason"
                options={copy.reasons.map(value => ({ value, label: value }))}
                className={FIELD_CLASS}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
                helpers={formik.getFieldHelpers("reason")}
            />
            <TextareaField
                label="Additional Details"
                placeholder="Provide more information..."
                maxLength={ADMIN_STATUS_DETAILS_MAX}
                className={`${FIELD_CLASS} [&>textarea]:h-21.5 [&>textarea]:min-h-21.5`}
                field={formik.getFieldProps("details")}
                meta={formik.getFieldMeta("details")}
            />
            <DateField
                label="Effective Date"
                minDate={toIsoDate(new Date())}
                className={FIELD_CLASS}
                field={formik.getFieldProps("effectiveDate")}
                meta={formik.getFieldMeta("effectiveDate")}
                helpers={formik.getFieldHelpers("effectiveDate")}
            />
            <CheckboxField
                label={copy.notify}
                className="[&>label]:font-medium"
                field={formik.getFieldProps({
                    name: "notify",
                    type: "checkbox",
                })}
                meta={formik.getFieldMeta("notify")}
            />
        </AdminDialog>
    );
}
