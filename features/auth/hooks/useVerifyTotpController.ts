"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { login } from "@/features/auth/reducer/authSlice";
import type { AdminPortal, AdminRole } from "@/features/auth/types";
import {
    DEFAULT_ROLE_PERMISSIONS,
    ROLE_LABELS,
} from "@/features/permissions/catalog";
import { useAppDispatch } from "@/redux/hook";

export const CODE_EXPIRED_MESSAGE =
    "Code expired. Please enter the current code from your authenticator app.";

export const CODE_WRONG_MESSAGE =
    "That code is not correct. Check your authenticator app and try again.";

const schema = Yup.object({
    code: Yup.string()
        .required("Enter the 6 digit code")
        .matches(/^\d{6}$/, "Enter all 6 digits"),
});

// STUB: this test email signs in as a Platform Super Admin (spec 0004).
const STUB_PLATFORM_EMAIL = "platform@careconnect.test"; // STUB:

// STUB: these test emails sign in as their role; any other email is a Tenant
// Super Admin.
const STUB_EMAIL_ROLES: Record<string, AdminRole> = {
    "clinical@careconnect.test": "CLINICAL_MANAGER", // STUB:
    "finance@careconnect.test": "FINANCE_MANAGER", // STUB:
    "kyc@careconnect.test": "KYC_OFFICER", // STUB:
    "supervisors@careconnect.test": "SUPERVISOR_MANAGER", // STUB:
    "support@careconnect.test": "SUPPORT_AGENT", // STUB:
    "readonly@careconnect.test": "READ_ONLY_VIEWER", // STUB:
};

export type TotpValues = Yup.InferType<typeof schema>;

type UseVerifyTotpControllerOptions = {
    /** The email accepted on the credentials step. */
    email: string;
};

/**
 * The code step: a 6 digit code from the admin's authenticator app (TOTP).
 * There is no API yet, so `onSubmit` checks fixed test codes. Every such line
 * is marked `STUB:`; replace them with the real call when it lands. It does
 * not navigate: `SignInScreen` owns the redirect off `/sign-in`.
 */
export function useVerifyTotpController({
    email,
}: UseVerifyTotpControllerOptions) {
    const dispatch = useAppDispatch();
    const [serverError, setServerError] = React.useState<string | null>(null);

    const formik = useFormik<TotpValues>({
        initialValues: { code: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            setServerError(null);

            // STUB: 000000 is an expired code, 111111 a wrong one.
            const stubError =
                values.code === "000000"
                    ? CODE_EXPIRED_MESSAGE
                    : values.code === "111111"
                      ? CODE_WRONG_MESSAGE
                      : null;

            if (stubError) {
                setServerError(stubError);
                await helpers.setFieldValue("code", "", false);
                await helpers.setFieldTouched("code", false, false);
                return;
            }

            // STUB: any other code signs in, with the role and portal picked
            // from the email.
            const stubKey = email.trim().toLowerCase(); // STUB:
            const portal: AdminPortal = // STUB:
                stubKey === STUB_PLATFORM_EMAIL ? "platform" : "tenant"; // STUB:
            const role: AdminRole = Object.hasOwn(STUB_EMAIL_ROLES, stubKey) // STUB:
                ? STUB_EMAIL_ROLES[stubKey] // STUB:
                : "SUPER_ADMIN"; // STUB:
            const isPlatform = portal === "platform"; // STUB:
            dispatch(
                login({
                    id: isPlatform // STUB:
                        ? `stub-platform-${role.toLowerCase()}` // STUB:
                        : `stub-${role.toLowerCase()}`, // STUB:
                    name: isPlatform // STUB:
                        ? `Stub Platform ${ROLE_LABELS[role]}` // STUB:
                        : `Stub ${ROLE_LABELS[role]}`, // STUB:
                    email, // STUB:
                    role, // STUB:
                    portal, // STUB:
                    permissions: [...DEFAULT_ROLE_PERMISSIONS[role]], // STUB:
                }),
            );
            // SignInScreen sees the new session and navigates (spec 0003, AC-10).
        },
    });

    return { formik, isLoading: formik.isSubmitting, serverError };
}
