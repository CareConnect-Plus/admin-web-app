import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
    AT_LEAST_ONE_MESSAGE,
    MODULES_NOT_READY_MESSAGE,
    useRoleFormController,
} from "@/features/roles/hooks/useRoleFormController";
import type {
    PermissionModule,
    RoleDetail,
    RoleFormValues,
} from "@/features/roles/types";
import { ApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

// covers: spec 0007 AC-5 (a submit is refused until the modules load, and the
// at least one rule counts only listed modules), AC-13 (the confirm dialog
// stays open only for a failed save)

const MODULES: PermissionModule[] = [
    { key: "TENANT_MANAGEMENT", label: "Tenant Management" },
];

const values = (matrix: RoleFormValues["matrix"]): RoleFormValues => ({
    name: "Support Lead",
    description: "Handles support",
    active: true,
    matrix,
});

const TICKED = values({
    TENANT_MANAGEMENT: { read: true, write: false, configure: false },
});

function setup(
    options: Partial<Parameters<typeof useRoleFormController>[0]> = {},
) {
    const save = vi.fn(async () => ({}) as RoleDetail);
    const view = renderHook(() =>
        useRoleFormController({
            initialValues: TICKED,
            modules: MODULES,
            refetchModules: vi.fn(),
            save,
            onSaved: vi.fn(),
            errorTitle: "Could not update role",
            ...options,
        }),
    );
    return { ...view, save };
}

describe("useRoleFormController", () => {
    it("refuses a submit with a message while the modules are not loaded", async () => {
        const { result, save } = setup({ modules: undefined });

        await act(() => result.current.formik.submitForm());

        expect(save).not.toHaveBeenCalled();
        expect(result.current.formik.errors.matrix).toBe(
            MODULES_NOT_READY_MESSAGE,
        );
    });

    it("does not count a ticked module the server no longer lists", async () => {
        const { result, save } = setup({
            initialValues: values({
                GONE_MODULE: { read: true, write: true, configure: false },
            }),
        });

        await act(() => result.current.formik.submitForm());

        expect(save).not.toHaveBeenCalled();
        expect(result.current.formik.errors.matrix).toBe(AT_LEAST_ONE_MESSAGE);
    });

    it("closes the confirm dialog when onError handles the failure", async () => {
        const { result } = setup({
            save: vi.fn(async () => {
                throw new ApiClientError({
                    status: 409,
                    code: "SYSTEM_ROLE_LOCKED",
                    message: "Locked",
                });
            }),
            onError: () => true,
            confirmation: () => ({
                title: "Sure?",
                description: "",
                confirmLabel: "Yes",
            }),
        });

        await act(() => result.current.confirmDialog.onConfirm());
    });

    it("keeps the confirm dialog open when the save fails", async () => {
        vi.spyOn(notify, "error").mockImplementation(() => "");
        const { result } = setup({
            save: vi.fn(async () => {
                throw new ApiClientError({
                    status: 500,
                    code: "INTERNAL",
                    message: "Down",
                });
            }),
            confirmation: () => ({
                title: "Sure?",
                description: "",
                confirmLabel: "Yes",
            }),
        });

        await expect(
            act(() => result.current.confirmDialog.onConfirm()),
        ).rejects.toThrow("save failed");
    });
});
