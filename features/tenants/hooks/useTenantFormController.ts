"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    OrganizationType,
    Tenant,
    TenantInput,
} from "@/features/tenants/types";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

export const NAME_MAX = 100; // ASSUMED: the contract gives no limit
export const EMAIL_MAX = 254;
/** One DNS label. */
export const SUBDOMAIN_MAX = 63;

const DIAL_CODE = "+234";
const SUBDOMAIN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export type TenantFormValues = {
    name: string;
    organizationType: OrganizationType | null;
    subdomain: string;
    contactName: string;
    contactEmail: string;
    /** The part after +234. */
    contactPhone: string;
    /** Only asked for when provisioning. */
    planCode: string | null;
};

/** The ten digits after +234, however the number was typed or pasted. */
export const localPhone = (value: string) =>
    value.replace(/\D/g, "").replace(/^(?:234)?0?(?=\d{10}$)/, "");

const schema = Yup.object({
    name: Yup.string().trim().required("Enter the organization name"),
    organizationType: Yup.string()
        .nullable()
        .required("Choose the organization type"),
    subdomain: Yup.string()
        .trim()
        .lowercase()
        .required("Enter a subdomain")
        .matches(SUBDOMAIN, "Use only letters, numbers and hyphens"),
    contactName: Yup.string().trim().required("Enter the contact's full name"),
    contactEmail: Yup.string()
        .trim()
        .required("Enter the contact's email address")
        .email("Enter an email address like name@example.com"),
    contactPhone: Yup.string()
        .required("Enter the contact's phone number")
        .test(
            "digits",
            "Enter the 10 digits after +234",
            value => !value || localPhone(value).length === 10,
        ),
});

const provisionSchema = schema.shape({
    planCode: Yup.string().nullable().required("Choose a subscription plan"),
});

/** What both forms send, trimmed and in the wire's formats. */
export type TenantFormInput = {
    record: TenantInput & { subdomain: string };
    /** Null when editing. */
    planCode: string | null;
};

/**
 * Provision New Tenant, or Edit Tenant Record when `tenant` is given, which
 * leaves the plan out. A subdomain that is in use shows under its field; any
 * other failure is a toast, and the form keeps what was typed.
 */
export function useTenantFormController({
    tenant,
    onSave,
}: {
    tenant: Tenant | null;
    onSave: (input: TenantFormInput) => Promise<void>;
}) {
    const formik = useFormik<TenantFormValues>({
        initialValues: {
            name: tenant?.name ?? "",
            organizationType:
                (tenant?.organizationType as OrganizationType | undefined) ??
                null,
            subdomain: tenant?.subdomain ?? "",
            contactName: tenant?.contactName ?? "",
            contactEmail: tenant?.contactEmail ?? "",
            contactPhone: localPhone(tenant?.contactPhone ?? "").replace(
                /^(\d{3})(\d{3})(\d{4})$/,
                "$1 $2 $3",
            ),
            planCode: tenant?.planCode ?? null,
        },
        validationSchema: tenant ? schema : provisionSchema,
        onSubmit: async (values, helpers) => {
            if (!values.organizationType) return;
            try {
                await onSave({
                    record: {
                        name: values.name.trim(),
                        organizationType: values.organizationType,
                        subdomain: values.subdomain.trim().toLowerCase(),
                        contactName: values.contactName.trim(),
                        contactEmail: values.contactEmail.trim(),
                        contactPhone: `${DIAL_CODE}${localPhone(values.contactPhone)}`,
                    },
                    planCode: tenant ? null : values.planCode,
                });
            } catch (thrown) {
                const error = toApiClientError(thrown);
                // ASSUMED: provisioning answers it too. Documented for editing.
                if (error.code === "SUBDOMAIN_IN_USE")
                    helpers.setFieldError(
                        "subdomain",
                        "Another tenant uses this subdomain",
                    );
                else if (error.code !== "SESSION_ENDED")
                    notify.error(
                        tenant
                            ? "Tenant not updated"
                            : "Tenant not provisioned",
                        error.message,
                    );
            }
        },
    });

    const { planCode, ...fields } = formik.values;
    const filled =
        Object.values(fields).every(value => value?.trim()) &&
        (tenant !== null || planCode !== null);

    return { formik, filled, isLoading: formik.isSubmitting };
}
