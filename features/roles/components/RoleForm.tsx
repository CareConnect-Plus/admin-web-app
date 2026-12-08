"use client";

import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { SwitchField } from "@/components/form/switch-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { QueryErrorState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import {
    PermissionMatrix,
    PermissionMatrixSkeleton,
} from "@/features/roles/components/PermissionMatrix";
import { useDiscardGuard } from "@/features/roles/hooks/useDiscardGuard";
import type { useRoleFormController } from "@/features/roles/hooks/useRoleFormController";
import type { PermissionModule } from "@/features/roles/types";
import { visibleError } from "@/components/form/types";
import type { ApiClientError } from "@/lib/api/errors";

type RoleFormProps = {
    controller: ReturnType<typeof useRoleFormController>;
    modules: UseQueryResult<PermissionModule[], ApiClientError>;
    /** "Save Role" or "Save Changes". */
    submitLabel: string;
    /** Where Cancel goes: `/roles` on create, the role on edit (AC-10). */
    cancelHref: string;
    /** Blocks Save with this reason, such as "No changes yet" (AC-9). */
    submitBlockedReason?: string;
};

/**
 * The create and edit form body (spec 0007 AC-5 to AC-10): name,
 * description, status switch, the editable matrix, and Cancel and Save. Save
 * is never greyed out for invalid values.
 */
export function RoleForm({
    controller,
    modules,
    submitLabel,
    cancelHref,
    submitBlockedReason,
}: RoleFormProps) {
    const { formik, toggle, dirty, isLoading } = controller;
    const guard = useDiscardGuard(dirty);
    const matrixErrorId = React.useId();
    const matrixError = visibleError(formik.getFieldMeta("matrix"));

    const save = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            ariaDisabled={submitBlockedReason !== undefined}
        >
            {submitLabel}
        </SubmitButton>
    );

    return (
        <>
            <Form formik={formik} aria-label="Role" className="gap-8">
                <div className="grid items-start gap-6 lg:grid-cols-[437px_minmax(0,1fr)]">
                    <div className="flex flex-col gap-6">
                        <TextField
                            label="Role Name"
                            placeholder="Enter a role name"
                            autoComplete="off"
                            required
                            field={formik.getFieldProps("name")}
                            meta={formik.getFieldMeta("name")}
                        />
                        <TextareaField
                            label="Role Description"
                            placeholder="Describe the purpose and responsibilities of this role"
                            required
                            rows={4}
                            field={formik.getFieldProps("description")}
                            meta={formik.getFieldMeta("description")}
                        />
                        <SwitchField
                            label="Role Status"
                            hint={
                                formik.values.active
                                    ? "Active - Users can be assigned this role"
                                    : "Inactive - Users cannot be assigned this role"
                            }
                            field={formik.getFieldProps("active")}
                            meta={formik.getFieldMeta("active")}
                            helpers={formik.getFieldHelpers("active")}
                            className="bg-card rounded-lg"
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <section
                            aria-labelledby={`${matrixErrorId}-title`}
                            className="border-border bg-card flex flex-col gap-6 overflow-hidden rounded-xl border shadow-sm"
                        >
                            <div className="flex flex-col gap-1 px-6 pt-6">
                                <h2
                                    id={`${matrixErrorId}-title`}
                                    className="text-foreground text-lg font-semibold"
                                >
                                    Role permissions
                                </h2>
                                <p className="text-muted-foreground text-sm">
                                    Configure Read, Write and Configure
                                    permissions across the available modules.
                                </p>
                            </div>
                            {modules.isPending ? (
                                <PermissionMatrixSkeleton />
                            ) : modules.isError ? (
                                <QueryErrorState
                                    error={modules.error}
                                    onRetry={() => void modules.refetch()}
                                    title="We could not load the permissions"
                                />
                            ) : (
                                <PermissionMatrix
                                    modules={modules.data}
                                    values={formik.values.matrix}
                                    label="Role permissions"
                                    onToggle={toggle}
                                    invalid={!!matrixError}
                                    describedBy={
                                        matrixError ? matrixErrorId : undefined
                                    }
                                />
                            )}
                        </section>
                        {matrixError && (
                            <p
                                id={matrixErrorId}
                                className="text-danger text-sm"
                            >
                                {matrixError}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex justify-end gap-3">
                    <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        onClick={() => guard.leave(cancelHref)}
                    >
                        Cancel
                    </Button>
                    {submitBlockedReason ? (
                        <DisabledReason reason={submitBlockedReason}>
                            {save}
                        </DisabledReason>
                    ) : (
                        save
                    )}
                </div>
            </Form>
            <ConfirmDialog {...controller.confirmDialog} tone="warning" />
            <ConfirmDialog
                {...guard.dialog}
                tone="warning"
                title="Discard changes?"
                description="Your changes to this role will be lost."
                confirmLabel="Discard"
            />
        </>
    );
}
