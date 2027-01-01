"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    OrganizationType,
    Tenant,
    TenantInput,
} from "@/features/tenants/types";
import { isRetryable, toApiClientError } from "@/lib/api/errors";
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
    value
        .replace(/\D/g, "")
        .replace(/^234$/, "") // The code alone is no number.
        .replace(/^(?:234)?0?(?=\d{10}$)/, "");

const initialValues = (tenant: Tenant | null): TenantFormValues => ({
    name: tenant?.name ?? "",
    organizationType:
        (tenant?.organizationType as OrganizationType | undefined) ?? null,
    subdomain: tenant?.subdomain ?? "",
    contactName: tenant?.contactName ?? "",
    contactEmail: tenant?.contactEmail ?? "",
    contactPhone: localPhone(tenant?.contactPhone ?? "").replace(
        /^(\d{3})(\d{3})(\d{4})$/,
        "$1 $2 $3",
    ),
    planCode: tenant?.planCode ?? null,
});

/**
 * Provisioning needs every field. Editing needs the name and the contact's name
 * and email; the type, subdomain and phone may stay empty, but one that was
 * filled cannot be cleared (AC-5).
 */
function schemaFor(opened: TenantFormValues | null) {
    const need = (filled: string | null | undefined, message: string) =>
        Yup.string()
            .trim()
            .nullable()
            .test(
                "needed",
                message,
                value => Boolean(value) || (opened !== null && !filled),
            );
    return Yup.object({
        name: Yup.string().trim().required("Enter the organization name"),
        organizationType: need(
            opened?.organizationType,
            "Choose the organization type",
        ),
        subdomain: need(opened?.subdomain, "Enter a subdomain")
            .lowercase()
            .test(
                "subdomain",
                "Use only letters, numbers and hyphens",
                value =>
                    !value ||
                    value === opened?.subdomain.toLowerCase() ||
                    SUBDOMAIN.test(value),
            ),
        contactName: Yup.string()
            .trim()
            .required("Enter the contact's full name"),
        contactEmail: Yup.string()
            .trim()
            .required("Enter the contact's email address")
            .email("Enter an email address like name@example.com"),
        contactPhone: need(
            opened?.contactPhone,
            "Enter the contact's phone number",
        ).test(
            "digits",
            "Enter the 10 digits after +234",
            value =>
                !value ||
                value === opened?.contactPhone ||
                localPhone(value).length === 10,
        ),
        planCode: opened
            ? Yup.string().nullable()
            : Yup.string().nullable().required("Choose a subscription plan"),
    });
}

/** What was typed, trimmed and in the wire's formats. Empty fields are left out. */
export const toRecord = (values: TenantFormValues) => ({
    name: values.name.trim(),
    organizationType: values.organizationType ?? undefined,
    subdomain: values.subdomain.trim().toLowerCase() || undefined,
    contactName: values.contactName.trim(),
    contactEmail: values.contactEmail.trim(),
    contactPhone: localPhone(values.contactPhone)
        ? `${DIAL_CODE}${localPhone(values.contactPhone)}`
        : undefined,
});

/**
 * What saving an edit sends: this admin's changes, and every other field
 * exactly as it is `now`, which may hold someone else's change (AC-13).
 */
export function toRecordInput(
    values: TenantFormValues,
    opened: Tenant,
    now: Tenant,
): TenantInput {
    const before = initialValues(opened);
    const typed = toRecord(values);
    const pick = <Name extends keyof typeof typed>(name: Name) =>
        values[name] === before[name]
            ? ((now[name] || undefined) as (typeof typed)[Name] | undefined)
            : typed[name];
    return {
        name: pick("name") ?? typed.name,
        organizationType: pick("organizationType"),
        subdomain: pick("subdomain"),
        contactName: pick("contactName") ?? typed.contactName,
        contactEmail: pick("contactEmail") ?? typed.contactEmail,
        // The code alone is no number, so it is not sent back.
        contactPhone: localPhone(pick("contactPhone") ?? "")
            ? pick("contactPhone")
            : undefined,
    };
}

/**
 * Provision New Tenant, or Edit Tenant Record when `tenant` is given, which
 * leaves the plan out. `tenant` must stay the version the form opened with. A
 * subdomain that is in use shows under its field; any other failure is a toast,
 * and the form keeps what was typed.
 */
export function useTenantFormController({
    tenant,
    onSave,
}: {
    tenant: Tenant | null;
    onSave: (values: TenantFormValues) => Promise<void>;
}) {
    const initial = initialValues(tenant);
    const formik = useFormik<TenantFormValues>({
        initialValues: initial,
        validationSchema: schemaFor(tenant ? initial : null),
        onSubmit: async (values, helpers) => {
            try {
                await onSave(values);
            } catch (thrown) {
                const error = toApiClientError(thrown);
                // ASSUMED: provisioning answers it too. Documented for editing.
                if (error.code === "SUBDOMAIN_IN_USE")
                    helpers.setFieldError(
                        "subdomain",
                        "Another tenant uses this subdomain",
                    );
                else if (!tenant && isRetryable(error))
                    notify.error(
                        "Tenant not confirmed",
                        "We could not confirm that this tenant was added. Look for it in the tenant list before you try again.",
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

    /** Editing: a field that was empty when the form opened may stay so. */
    const optional = (
        name: "organizationType" | "subdomain" | "contactPhone",
    ) => tenant !== null && !initial[name];

    const { planCode, ...fields } = formik.values;
    const filled =
        Object.entries(fields).every(
            ([name, value]) =>
                value?.trim() ||
                ((name === "organizationType" ||
                    name === "subdomain" ||
                    name === "contactPhone") &&
                    optional(name)),
        ) &&
        (tenant !== null || planCode !== null);

    return { formik, filled, optional, isLoading: formik.isSubmitting };
}
