"use client";

import * as React from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";

import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { buttonVariants } from "@/components/ui/button";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { UserGroupIcon } from "@/features/shell/icons";
import { PlanField } from "@/features/tenants/components/PlanOption";
import {
    EMAIL_MAX,
    NAME_MAX,
    SUBDOMAIN_MAX,
    useTenantFormController,
    type TenantFormInput,
} from "@/features/tenants/hooks/useTenantFormController";
import {
    provisionTenantStub,
    updateTenantStub,
    useTenantsStub,
} from "@/features/tenants/stubs/tenants";
import {
    ORGANIZATION_TYPE,
    SUBDOMAIN_SUFFIX,
} from "@/features/tenants/tenantLabels";
import type { Tenant } from "@/features/tenants/types";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

const LIST = "/tenants";

const TYPE_OPTIONS = Object.entries(ORGANIZATION_TYPE).map(
    ([value, label]) => ({ value, label }),
);

/** This Figma frame draws 48px controls with a 6px radius, 4px under the label. */
const FIELD = "gap-1 [&>label]:leading-4.5";
const INPUT_CLASS = `${FIELD} **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3`;
/** The same box when text sits inside it, before or after the value. */
const GROUP_CLASS = `${FIELD} **:data-[slot=input-group]:h-12 **:data-[slot=input-group]:rounded-sm **:data-[slot=input-group]:px-3`;
const SELECT_CLASS = `${FIELD} **:data-[slot=select-trigger]:h-12 **:data-[slot=select-trigger]:rounded-sm **:data-[slot=select-trigger]:px-3 [&_button_svg]:size-5`;

/** Edit Tenant Record. The Figma draws the button but not the form. */
export function EditTenantScreen({ tenantId }: { tenantId: string }) {
    const record = useTenantsStub().find(r => r.tenant.id === tenantId); // STUB: becomes the tenant detail query
    if (!record) notFound();
    return <TenantFormScreen tenant={record.tenant} />;
}

/**
 * Provision New Tenant (spec 0029, Figma nodes 4604:118569 and 4604:118629),
 * or Edit Tenant Record when `tenant` is given: the same fields without the
 * plan, which Subscription configuration covers. UI only.
 */
export function TenantFormScreen({
    tenant = null,
}: {
    tenant?: Tenant | null;
}) {
    const router = useRouter();
    const user = useAppSelector(selectUser);
    const back = tenant ? `${LIST}/${tenant.id}` : LIST;

    const update = async (
        current: Tenant,
        { record: input }: TenantFormInput,
    ) => {
        const result = await updateTenantStub(current.id, input); // STUB: becomes the edit tenant mutation
        if (result === "saved") {
            notify.success(
                "Tenant record updated",
                `${input.name} is up to date.`,
            );
            router.push(back);
        }
        return result;
    };

    const provision = async ({ record: input, planCode }: TenantFormInput) => {
        const result = await provisionTenantStub(
            {
                organizationName: input.name,
                organizationSlug: input.subdomain, // ASSUMED: the form has no separate slug
                organizationType: input.organizationType,
                subdomain: input.subdomain,
                subscriptionTier: planCode ?? "",
                adminFullName: input.contactName,
                adminEmail: input.contactEmail,
                adminPhone: input.contactPhone,
            },
            user?.fullName ?? "Platform admin",
        ); // STUB: becomes the provision tenant mutation
        if (result === "saved") {
            notify.success(
                "Tenant provisioned successfully!",
                `${input.name} has been successfully added to CareConnect. An invitation link has been sent to the primary contact.`,
            );
            router.push(back);
        }
        return result;
    };

    const { formik, filled, isLoading } = useTenantFormController({
        tenant,
        onSave: input => (tenant ? update(tenant, input) : provision(input)),
    });

    const blocked = !filled
        ? "Fill in every field first"
        : tenant && !formik.dirty
          ? "No changes yet"
          : null;
    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            className="h-12 px-4 font-semibold"
        >
            {tenant ? "Save Changes" : "Provision Tenant"}
        </SubmitButton>
    );

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                className="gap-4.5 [&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div>div:first-child]:gap-1.75"
                breadcrumb={[
                    {
                        label: "Tenant Management",
                        href: LIST,
                        icon: UserGroupIcon,
                    },
                    ...(tenant ? [{ label: "Tenant detail", href: back }] : []),
                    { label: tenant ? "Edit tenant" : "Add tenant" },
                ]}
                title={tenant ? "Edit Tenant Record" : "Provision New Tenant"}
                description={
                    <span className="block text-base leading-[normal]">
                        {tenant
                            ? `Update the organization and primary contact details for ${tenant.name}.`
                            : "Enter the organisation's details to create a new CareConnect tenant."}
                    </span>
                }
            />
            <Form formik={formik} className="gap-8">
                <div className="grid items-start gap-5 xl:grid-cols-2">
                    <div
                        className={cn(
                            "flex min-w-0 flex-col gap-5",
                            // Without the plan there is no second column to share.
                            tenant &&
                                "xl:col-span-2 xl:grid xl:grid-cols-2 xl:items-start",
                        )}
                    >
                        <FormCard title="Organization Information">
                            <TextField
                                label="Organization Name"
                                placeholder="Enter organization name"
                                autoComplete="off"
                                maxLength={NAME_MAX}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("name")}
                                meta={formik.getFieldMeta("name")}
                            />
                            <SelectField
                                label="Organization Type"
                                placeholder="Select the organization type"
                                options={TYPE_OPTIONS}
                                className={SELECT_CLASS}
                                field={formik.getFieldProps("organizationType")}
                                meta={formik.getFieldMeta("organizationType")}
                                helpers={formik.getFieldHelpers(
                                    "organizationType",
                                )}
                            />
                            <TextField
                                label="Subdomain"
                                placeholder="Enter subdomain for this organization"
                                autoComplete="off"
                                maxLength={SUBDOMAIN_MAX}
                                suffix={SUBDOMAIN_SUFFIX}
                                className={GROUP_CLASS}
                                field={formik.getFieldProps("subdomain")}
                                meta={formik.getFieldMeta("subdomain")}
                            />
                        </FormCard>
                        <FormCard title="Primary Contact Details">
                            <TextField
                                label="Full Name"
                                placeholder="Enter full name"
                                autoComplete="off"
                                maxLength={NAME_MAX}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("contactName")}
                                meta={formik.getFieldMeta("contactName")}
                            />
                            <TextField
                                label="Email Address"
                                type="email"
                                placeholder="Enter email address"
                                autoComplete="off"
                                maxLength={EMAIL_MAX}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("contactEmail")}
                                meta={formik.getFieldMeta("contactEmail")}
                            />
                            <TextField
                                label="Phone Number"
                                type="tel"
                                placeholder="000 0000 000"
                                autoComplete="off"
                                maxLength={20}
                                prefix="+234"
                                className={GROUP_CLASS}
                                field={formik.getFieldProps("contactPhone")}
                                meta={formik.getFieldMeta("contactPhone")}
                            />
                        </FormCard>
                    </div>
                    {!tenant && (
                        <FormCard title="Subscription Plan">
                            <PlanField
                                label="Subscription plan"
                                field={formik.getFieldProps("planCode")}
                                meta={formik.getFieldMeta("planCode")}
                                helpers={formik.getFieldHelpers("planCode")}
                            />
                        </FormCard>
                    )}
                </div>
                <div className="flex flex-wrap justify-end gap-4">
                    <Link
                        href={back}
                        className={cn(
                            buttonVariants({ variant: "secondary" }),
                            "h-12 min-w-28 font-semibold",
                        )}
                    >
                        Cancel
                    </Link>
                    {blocked ? (
                        <DisabledReason reason={blocked}>
                            {submit}
                        </DisabledReason>
                    ) : (
                        submit
                    )}
                </div>
            </Form>
        </div>
    );
}

function FormCard({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex min-w-0 flex-col gap-4 rounded-md border p-5"
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-semibold"
            >
                {title}
            </h2>
            <div className="flex flex-col gap-6">{children}</div>
        </section>
    );
}
