"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import type { AccessLevel } from "@/features/permissions/modules";
import {
    hasAnyFlag,
    isRoleFormDirty,
    NO_FLAGS,
    toggleFlag,
    toRoleInput,
} from "@/features/roles/matrix";
import type {
    MatrixValues,
    PermissionModule,
    RoleDetail,
    RoleFormValues,
    RoleInput,
} from "@/features/roles/types";
import { toApiClientError } from "@/lib/api/errors";
import { LIMITS } from "@/lib/limits";
import { notify } from "@/lib/notify";

export const NAME_TAKEN_MESSAGE = "A role with this name already exists.";
export const AT_LEAST_ONE_MESSAGE =
    "Please select at least one permission before saving.";
export const MODULES_NOT_READY_MESSAGE =
    "Wait for the permissions to load before saving.";

const { name: NAME, description: DESCRIPTION } = LIMITS.role;
const NAME_LENGTH_MESSAGE = `Role name must be ${NAME.min} to ${NAME.max} characters`;

/**
 * The field rules and their copy (spec 0007 AC-5, AC-7). The matrix rule
 * checks only the modules the server lists, since `toRoleInput` sends no
 * others, and refuses a submit until that list has loaded (AC-5).
 */
export const roleFormSchema = (
    modules: readonly PermissionModule[] | undefined,
) =>
    Yup.object({
        name: Yup.string()
            .trim()
            .required("Enter a role name")
            .min(NAME.min, NAME_LENGTH_MESSAGE)
            .max(NAME.max, NAME_LENGTH_MESSAGE),
        description: Yup.string()
            .trim()
            .required("Enter a role description")
            .max(
                DESCRIPTION.max,
                `Description must be ${DESCRIPTION.max} characters or fewer`,
            ),
        active: Yup.boolean().required(),
        matrix: Yup.mixed<MatrixValues>().test(
            "at-least-one",
            AT_LEAST_ONE_MESSAGE,
            (value, context) => {
                if (!modules) {
                    return context.createError({
                        message: MODULES_NOT_READY_MESSAGE,
                    });
                }
                const listed = Object.fromEntries(
                    modules.map(({ key }) => [key, value?.[key] ?? NO_FLAGS]),
                );
                return hasAnyFlag(listed);
            },
        ),
    });

type UseRoleFormControllerOptions = {
    initialValues: RoleFormValues;
    /** From `GET /roles/modules`; undefined while loading or after a failure. */
    modules: readonly PermissionModule[] | undefined;
    /** Refetches the module list, after an `INVALID_MODULE`. */
    refetchModules: () => void;
    /** The create or update call. */
    save: (input: RoleInput) => Promise<RoleDetail>;
    /**
     * Runs after the form has reset to the saved values, so no prompt fires.
     * The form stays submitting until a returned promise settles.
     */
    onSaved: (role: RoleDetail) => void | Promise<void>;
    /** "Could not create role" or "Could not update role" (AC-18). */
    errorTitle: string;
    /**
     * Handles an error code before the shared mapping, such as edit's
     * `SYSTEM_ROLE_LOCKED`. Return true when handled.
     */
    onError?: (code: string, message: string) => boolean;
    /**
     * A warning to confirm before this save goes out, or null for none: the
     * deactivate warning (AC-9, AC-13) or the self lockout (AC-17).
     */
    confirmation?: (values: RoleFormValues) => SaveConfirmation | null;
};

export type SaveConfirmation = {
    title: string;
    description: string;
    confirmLabel: string;
};

/**
 * The create and edit role form (spec 0007 AC-5 to AC-10). The form never
 * reinitialises, so a background refetch cannot wipe edits.
 */
export function useRoleFormController({
    initialValues,
    modules,
    refetchModules,
    save,
    onSaved,
    errorTitle,
    onError,
    confirmation,
}: UseRoleFormControllerOptions) {
    // The text stays after closing, so the dialog never blanks as it fades.
    const [ask, setAsk] = React.useState<SaveConfirmation | null>(null);
    const [askOpen, setAskOpen] = React.useState(false);
    // Set by the dialog's confirm, so the next submit skips the question.
    const confirmed = React.useRef(false);
    // How the last save ended, so the confirm dialog knows whether to stay
    // open. Null when no save ran (validation stopped it).
    const lastOutcome = React.useRef<"saved" | "handled" | "failed" | null>(
        null,
    );

    const formik = useFormik<RoleFormValues>({
        initialValues,
        validationSchema: roleFormSchema(modules),
        enableReinitialize: false,
        onSubmit: async (values, helpers) => {
            // The schema refuses a submit without modules; this narrows.
            if (!modules) return;
            const question = confirmation?.(values) ?? null;
            if (question && !confirmed.current) {
                setAsk(question);
                setAskOpen(true);
                return;
            }
            confirmed.current = false;
            try {
                const saved = await save(toRoleInput(values, modules));
                lastOutcome.current = "saved";
                helpers.resetForm({ values });
                await onSaved(saved);
            } catch (caught) {
                const error = toApiClientError(caught);
                if (onError?.(error.code, error.message)) {
                    lastOutcome.current = "handled";
                    return;
                }
                lastOutcome.current = "failed";
                switch (error.code) {
                    case "ROLE_NAME_TAKEN":
                        helpers.setFieldError("name", NAME_TAKEN_MESSAGE);
                        return;
                    case "INVALID_NAME":
                        helpers.setFieldError("name", error.message);
                        return;
                    case "INVALID_DESCRIPTION":
                        helpers.setFieldError("description", error.message);
                        return;
                    case "INVALID_MODULE":
                        notify.error(errorTitle, error.message);
                        refetchModules();
                        return;
                    default:
                        notify.error(errorTitle, error.message);
                }
            }
        },
    });

    const toggle = (
        moduleKey: string,
        level: AccessLevel,
        checked: boolean,
    ) => {
        const matrix = formik.values.matrix;
        void formik.setFieldValue("matrix", {
            ...matrix,
            [moduleKey]: toggleFlag(
                matrix[moduleKey] ?? NO_FLAGS,
                level,
                checked,
            ),
        });
    };

    return {
        formik,
        toggle,
        /**
         * Props for the warning `ConfirmDialog`. Confirm saves; a failed save
         * keeps the dialog open (the design.md action contract).
         */
        confirmDialog: {
            open: askOpen,
            onOpenChange: setAskOpen,
            title: ask?.title ?? "",
            description: ask?.description ?? "",
            confirmLabel: ask?.confirmLabel ?? "",
            onConfirm: async () => {
                confirmed.current = true;
                lastOutcome.current = null;
                await formik.submitForm();
                if (lastOutcome.current === "failed") {
                    throw new Error("save failed");
                }
            },
        },
        dirty: isRoleFormDirty(formik.initialValues, formik.values),
        isLoading: formik.isSubmitting,
    };
}
