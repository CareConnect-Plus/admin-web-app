"use client";

import * as React from "react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    CANCEL_BUTTON,
    CardFooter,
    FIELD,
    ProfileSection,
    SAVE_BUTTON,
} from "@/features/profile/components/ProfileBits";
import { useChangePasswordController } from "@/features/profile/hooks/useChangePasswordController";

export function PasswordSection() {
    const titleId = React.useId();
    const { formik, fieldProps, isLoading } = useChangePasswordController();

    const save = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            className={SAVE_BUTTON}
        >
            Save Changes
        </SubmitButton>
    );

    return (
        <ProfileSection
            titleId={titleId}
            title="Password"
            description="Enter your current password to change your password. Saving signs you out on your other devices."
            className="[&>div:last-child]:shadow-xs"
        >
            <Form formik={formik} aria-labelledby={titleId} className="gap-0">
                <div className="grid gap-6 p-6 sm:grid-cols-2">
                    <TextField
                        label="Current password"
                        type="password"
                        autoComplete="current-password"
                        placeholder="Enter current password"
                        className={FIELD}
                        field={fieldProps("currentPassword")}
                        meta={formik.getFieldMeta("currentPassword")}
                    />
                    <TextField
                        label="New password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Enter new password"
                        className={FIELD}
                        field={fieldProps("newPassword")}
                        meta={formik.getFieldMeta("newPassword")}
                    />
                    <TextField
                        label="Confirm new password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Confirm new password"
                        className={`${FIELD} sm:col-span-2`}
                        field={fieldProps("confirmPassword")}
                        meta={formik.getFieldMeta("confirmPassword")}
                    />
                </div>
                <CardFooter>
                    <Button
                        variant="secondary"
                        className={CANCEL_BUTTON}
                        disabled={isLoading}
                        // Keeps focus in the field, so its error cannot move
                        // this button away before the click lands.
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => formik.resetForm()}
                    >
                        Cancel
                    </Button>
                    {formik.dirty ? (
                        save
                    ) : (
                        <DisabledReason reason="No changes yet">
                            {save}
                        </DisabledReason>
                    )}
                </CardFooter>
            </Form>
        </ProfileSection>
    );
}
