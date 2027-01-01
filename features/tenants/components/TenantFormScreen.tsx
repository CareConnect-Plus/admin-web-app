"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { UserGroupIcon } from "@/features/shell/icons";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import {
    tenantsMutations,
    tenantsQueries,
} from "@/features/tenants/api/tenantsQueries";
import { PlanField } from "@/features/tenants/components/PlanOption";
import { TenantGate } from "@/features/tenants/components/TenantGate";
import {
    EMAIL_MAX,
    NAME_MAX,
    SUBDOMAIN_MAX,
    toRecord,
    toRecordInput,
    useTenantFormController,
    type TenantFormValues,
} from "@/features/tenants/hooks/useTenantFormController";
import { recordClash } from "@/features/tenants/safety";
import {
    ORGANIZATION_TYPE,
    SUBDOMAIN_SUFFIX,
} from "@/features/tenants/tenantLabels";
import type { Tenant } from "@/features/tenants/types";
import { readFresh, useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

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
    const [turn, setTurn] = React.useState(0);
    return (
        <TenantGate tenantId={tenantId} fresh>
            {({ tenant }) => (
                <EditTenant
                    key={turn}
                    tenant={tenant}
                    onReload={() => setTurn(turn + 1)}
                />
            )}
        </TenantGate>
    );
}

/** Keeps the tenant as it was on opening, whatever refreshes behind it. */
function EditTenant({
    tenant: latest,
    onReload,
}: {
    tenant: Tenant;
    onReload: () => void;
}) {
    const [tenant] = React.useState(latest);
    return tenant.status === "DEACTIVATED" ? (
        <ReadOnlyTenant tenant={tenant} />
    ) : (
        <TenantFormScreen tenant={tenant} onReload={onReload} />
    );
}

const breadcrumbFor = (tenant: Tenant | null): BreadcrumbItem[] => [
    { label: "Tenant Management", href: LIST, icon: UserGroupIcon },
    ...(tenant
        ? [{ label: "Tenant detail", href: `${LIST}/${tenant.id}` }]
        : []),
    { label: tenant ? "Edit tenant" : "Add tenant" },
];

/** This Figma frame draws a 28px bold title, 7px above its text. */
const HEADER_CLASS =
    "gap-4.5 [&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div>div:first-child]:gap-1.75";

/** A deactivated tenant's edit page, opened by its URL (AC-18). */
function ReadOnlyTenant({ tenant }: { tenant: Tenant }) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={HEADER_CLASS}
                breadcrumb={breadcrumbFor(tenant)}
                title="Edit Tenant Record"
            />
            <section className="border-border bg-card rounded-md border">
                <EmptyState
                    size="panel"
                    icon={UserGroupSolidIcon}
                    title="This record can no longer change"
                    text={`${tenant.name} has been deactivated. Its record is kept, and you can still read it.`}
                    action={
                        <Link
                            href={`${LIST}/${tenant.id}`}
                            className={cn(
                                buttonVariants({
                                    variant: "secondary",
                                    size: "sm",
                                }),
                                "mt-3 font-semibold",
                            )}
                        >
                            View tenant
                        </Link>
                    }
                />
            </section>
        </div>
    );
}

const CLASH_TEXT = {
    saveText:
        "Someone else changed this tenant after you opened it. Reload to see their changes, which clears what you typed. Saving anyway keeps what you changed here, and keeps their changes everywhere else.",
    reloadText:
        "This tenant was deactivated after you opened it, so its record can no longer change. Reload to see it as it is now. This clears what you typed.",
};

/**
 * Provision New Tenant (spec 0029, Figma nodes 4604:118569 and 4604:118629),
 * or Edit Tenant Record when `tenant` is given: the same fields without the
 * plan, which Subscription configuration covers.
 */
export function TenantFormScreen({
    tenant = null,
    onReload,
}: {
    /** As it was when the form opened. */
    tenant?: Tenant | null;
    /** Starts the form again from the newest record. */
    onReload?: () => void;
}) {
    const clash = useClash();
    const router = useRouter();
    const queryClient = useQueryClient();
    const provisioning = useMutation(tenantsMutations.provision(queryClient));
    const updating = useMutation(
        tenantsMutations.update(queryClient, tenant?.id ?? ""),
    );
    const back = tenant ? `${LIST}/${tenant.id}` : LIST;

    const save = async (values: TenantFormValues) => {
        if (tenant) {
            const now = await readFresh(() => tenantsApi.detail(tenant.id));
            if (!now) return;
            const found = recordClash(tenant, now.tenant);
            const answer =
                found === "none" ? "save" : await clash.ask(found === "ask");
            if (answer === "cancel") return;
            if (answer === "reload") {
                queryClient.setQueryData(
                    tenantsQueries.detail(tenant.id).queryKey,
                    now,
                );
                onReload?.();
                return;
            }
            const input = toRecordInput(values, tenant, now.tenant);
            await updating.mutateAsync(input);
            notify.success(
                "Tenant record updated",
                `${input.name} is up to date.`,
            );
        } else {
            const input = toRecord(values);
            await provisioning.mutateAsync({
                organizationName: input.name,
                organizationSlug: input.subdomain ?? "", // ASSUMED: the form has no separate slug
                organizationType: input.organizationType,
                subdomain: input.subdomain,
                subscriptionTier: values.planCode ?? "",
                adminFullName: input.contactName,
                adminEmail: input.contactEmail,
                adminPhone: input.contactPhone,
            });
            notify.success(
                "Tenant provisioned successfully!",
                `${input.name} has been successfully added to CareConnect. An invitation link has been sent to the primary contact.`,
            );
        }
        router.push(back);
    };

    const { formik, filled, optional, isLoading } = useTenantFormController({
        tenant,
        onSave: save,
    });

    const optionalHint = (name: Parameters<typeof optional>[0]) =>
        optional(name) ? "Optional" : undefined;
    const blocked = !filled
        ? tenant
            ? "Fill in every needed field first"
            : "Fill in every field first"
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
            <PageHeader
                className={HEADER_CLASS}
                breadcrumb={breadcrumbFor(tenant)}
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
                                hint={optionalHint("organizationType")}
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
                                hint={optionalHint("subdomain")}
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
                                hint={optionalHint("contactPhone")}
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
            <ClashDialog {...clash.dialog} {...CLASH_TEXT} />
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
