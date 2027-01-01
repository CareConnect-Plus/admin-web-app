"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PencilIcon } from "@/features/notification-templates/icons";
import { Loaded } from "@/features/patients/components/PatientGate";
import { Can } from "@/features/permissions/components/Can";
import {
    CalendarAltIcon,
    MoneyIcon,
    SettingsIcon,
    UserGroupIcon,
} from "@/features/shell/icons";
import { tenantsApi } from "@/features/tenants/api/tenantsApi";
import {
    showVersion,
    tenantsMutations,
    tenantsQueries,
} from "@/features/tenants/api/tenantsQueries";
import { OverviewTab } from "@/features/tenants/components/OverviewTab";
import { RecordPaymentDialog } from "@/features/tenants/components/RecordPaymentDialog";
import { RenewalTab } from "@/features/tenants/components/RenewalTab";
import { SubscriptionSheet } from "@/features/tenants/components/SubscriptionSheet";
import { SubscriptionTab } from "@/features/tenants/components/SubscriptionTab";
import { TenantStatusBadge } from "@/features/tenants/components/TenantBits";
import {
    EndAccessDialog,
    ExtendRenewalDialog,
} from "@/features/tenants/components/TenantDialogs";
import { TenantGate } from "@/features/tenants/components/TenantGate";
import {
    DotsVerticalIcon,
    UserCrossIcon,
    UserRemoveIcon,
} from "@/features/tenants/icons";
import type { TenantVersion } from "@/features/tenants/safety";
import { hostOf, organizationTypeLabel } from "@/features/tenants/tenantLabels";
import type {
    ExtendRenewalInput,
    SubscriptionInput,
    TenantDetail,
    TenantStatusInput,
} from "@/features/tenants/types";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Tenant Management", href: "/tenants", icon: UserGroupIcon },
    { label: "Tenant detail" },
];

const TABS = [
    { value: "overview", label: "Overview" },
    { value: "subscription", label: "Subscription" },
    { value: "renewal", label: "Renewal Details" },
] as const;

const tabParam = parseAsStringLiteral(TABS.map(tab => tab.value)).withDefault(
    "overview",
);

type Dialog =
    | "configure"
    | "extend"
    | "payment"
    | "suspend"
    | "deactivate"
    | "reactivate"
    | null;

/**
 * One tenant (spec 0029, Figma nodes 4604:118085, 4604:118207 and
 * 4604:118320): its three tabs, Edit, and the menu its status allows.
 * Reads the URL, so it sits inside Suspense.
 */
export function TenantDetailScreen({ tenantId }: { tenantId: string }) {
    return (
        <TenantGate tenantId={tenantId}>
            {detail => <TenantDetailView detail={detail} />}
        </TenantGate>
    );
}

function TenantDetailView({ detail }: { detail: TenantDetail }) {
    const { tenant } = detail;
    const queryClient = useQueryClient();
    const subscription = useQuery(tenantsQueries.subscription(tenant.id));
    const configuring = useMutation(
        tenantsMutations.configure(queryClient, tenant.id),
    );
    const extending = useMutation(
        tenantsMutations.extendRenewal(queryClient, tenant.id),
    );
    const suspending = useMutation(
        tenantsMutations.suspend(queryClient, tenant.id),
    );
    const deactivating = useMutation(
        tenantsMutations.deactivate(queryClient, tenant.id),
    );
    const activating = useMutation(
        tenantsMutations.activate(queryClient, tenant.id),
    );
    const [tab, setTab] = useQueryState("tab", tabParam);
    const [dialog, setDialog] = React.useState<Dialog>(null);
    // Goes up each time a dialog opens, or reloads. As a key it makes the
    // dialog start from the tenant as it is then, and keep that version.
    const [turn, setTurn] = React.useState(0);
    // What a Reload read. This page's own record catches up a moment later.
    const [reloaded, setReloaded] = React.useState<TenantVersion | null>(null);
    const show = (name: Dialog, now: TenantVersion | null = null) => {
        setTurn(turn + 1);
        setReloaded(now);
        setDialog(name);
    };
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const dialogProps = (name: NonNullable<Dialog>) => ({
        open: dialog === name,
        onOpenChange: (open: boolean) => setDialog(open ? name : null),
    });

    const configure = async (input: SubscriptionInput) => {
        await configuring.mutateAsync(input);
        notify.success(
            "Subscription configuration saved",
            `The plan, limits, dates and features for ${tenant.name} are up to date.`,
        );
    };

    const reload = (now: TenantVersion) => {
        showVersion(queryClient, tenant.id, now);
        // A deactivated tenant is read only, so there is no form to go back to.
        show(
            now.detail.tenant.status === "DEACTIVATED" ? null : "configure",
            now,
        );
    };

    const extend = async (input: ExtendRenewalInput) => {
        await extending.mutateAsync(input);
        notify.success(
            "Renewal extended successfully",
            `The subscription for ${tenant.name} now renews on ${formatDate(input.renewalDate)}.`,
        );
    };

    const suspend = async (input: TenantStatusInput) => {
        await suspending.mutateAsync(input);
        notify.success(
            "Tenant suspended successfully",
            "The tenant's access has been restricted. Its data remains intact and accessible to authorized Super Admins.",
        );
    };

    const deactivate = async (input: TenantStatusInput) => {
        await deactivating.mutateAsync(input);
        notify.success(
            "Tenant deactivated successfully",
            "The tenant's access has been revoked, and its data retention period has been initiated.",
        );
    };

    const reactivate = async () => {
        await activating.mutateAsync();
        notify.success(
            "Tenant reactivated successfully",
            `Users at ${tenant.name} can access CareConnect again.`,
        );
    };

    const suspended = tenant.status === "SUSPENDED";
    const menu: {
        label: string;
        icon: typeof SettingsIcon;
        dialog: NonNullable<Dialog>;
    }[] = [
        {
            label: "Subscription configuration",
            icon: SettingsIcon,
            dialog: "configure",
        },
        // The server refuses to extend a renewal that was never set.
        ...(tenant.renewalDate
            ? [
                  {
                      label: "Extend renewal",
                      icon: CalendarAltIcon,
                      dialog: "extend" as const,
                  },
              ]
            : []),
        { label: "Record payment", icon: MoneyIcon, dialog: "payment" },
        suspended
            ? {
                  label: "Reactivate tenant",
                  icon: UserGroupIcon,
                  dialog: "reactivate",
              }
            : {
                  label: "Suspend tenant",
                  icon: UserRemoveIcon,
                  dialog: "suspend",
              },
        {
            label: "Deactivate tenant",
            icon: UserCrossIcon,
            dialog: "deactivate",
        },
    ];

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                titleRef={titleRef}
                className="gap-4.5 [&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center [&>div>div:first-child]:gap-1.75 [&>div>div:first-child>div]:gap-2.5 [&>div>div:last-child]:gap-4"
                breadcrumb={BREADCRUMB}
                title={tenant.name}
                titleAddon={<TenantStatusBadge status={tenant.status} />}
                description={
                    <span className="block text-base leading-[normal]">
                        {[
                            tenant.reference,
                            hostOf(tenant),
                            organizationTypeLabel(tenant.organizationType),
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                }
                actions={
                    // Deactivating cannot be undone, so then nothing is left to do.
                    tenant.status !== "DEACTIVATED" && (
                        <Can permission="TENANT_MANAGEMENT.write">
                            <Link
                                href={`/tenants/edit/${tenant.id}`}
                                className={cn(
                                    buttonVariants({ size: "lg" }),
                                    "gap-2 text-base font-semibold",
                                )}
                            >
                                <PencilIcon className="size-6" />
                                Edit Tenant Record
                            </Link>
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            variant="secondary"
                                            size="lg"
                                            className="w-9 px-0"
                                            aria-label="More actions"
                                        >
                                            <DotsVerticalIcon className="text-muted-foreground size-5" />
                                        </Button>
                                    }
                                />
                                <DropdownMenuContent
                                    align="end"
                                    className="w-87.5 max-w-[calc(100vw-2rem)]"
                                >
                                    {menu.map(item => (
                                        <DropdownMenuItem
                                            key={item.label}
                                            className="h-10.5 gap-2 font-semibold"
                                            onClick={() => show(item.dialog)}
                                        >
                                            <item.icon className="text-muted-foreground size-5" />
                                            {item.label}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </Can>
                    )
                }
            />

            <Tabs
                value={tab}
                onValueChange={value => void setTab(value as typeof tab)}
                className="gap-6"
            >
                <TabsList
                    variant="pill"
                    aria-label="Tenant sections"
                    className="[&>[data-slot=tabs-trigger]]:h-8.5 [&>[data-slot=tabs-trigger]]:px-2.75"
                >
                    {TABS.map(item => (
                        <TabsTrigger key={item.value} value={item.value}>
                            {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <TabsContent value="overview">
                    <OverviewTab detail={detail} />
                </TabsContent>
                <TabsContent value="subscription">
                    <Loaded query={subscription} label="the subscription">
                        {data => (
                            <SubscriptionTab
                                tenant={tenant}
                                subscription={data}
                            />
                        )}
                    </Loaded>
                </TabsContent>
                <TabsContent value="renewal">
                    <Loaded query={subscription} label="the renewal details">
                        {data => (
                            <RenewalTab tenant={tenant} subscription={data} />
                        )}
                    </Loaded>
                </TabsContent>
            </Tabs>

            <Can permission="TENANT_MANAGEMENT.write">
                {subscription.data ? (
                    <SubscriptionSheet
                        key={`configure-${turn}`}
                        {...dialogProps("configure")}
                        returnFocusTo={titleRef}
                        version={
                            reloaded ?? {
                                detail,
                                subscription: subscription.data,
                            }
                        }
                        onReload={reload}
                        onSave={configure}
                    />
                ) : (
                    <SideSheet
                        {...dialogProps("configure")}
                        returnFocusTo={titleRef}
                        title="Subscription Configuration"
                    >
                        <Loaded query={subscription} label="the subscription">
                            {() => null}
                        </Loaded>
                    </SideSheet>
                )}
                {(tenant.renewalDate || dialog === "extend") && (
                    <ExtendRenewalDialog
                        key={`extend-${turn}`}
                        {...dialogProps("extend")}
                        returnFocusTo={titleRef}
                        renewalDate={tenant.renewalDate ?? ""}
                        readTenant={async () => {
                            const now = await tenantsApi.detail(tenant.id);
                            queryClient.setQueryData(
                                tenantsQueries.detail(tenant.id).queryKey,
                                now,
                            );
                            return now.tenant;
                        }}
                        onSave={extend}
                    />
                )}
                <RecordPaymentDialog
                    key={`payment-${turn}`}
                    {...dialogProps("payment")}
                    returnFocusTo={titleRef}
                    tenant={tenant}
                    turn={turn}
                />
                <EndAccessDialog
                    {...dialogProps("suspend")}
                    returnFocusTo={titleRef}
                    action="suspend"
                    tenantName={tenant.name}
                    onSave={suspend}
                />
                <EndAccessDialog
                    {...dialogProps("deactivate")}
                    returnFocusTo={titleRef}
                    action="deactivate"
                    tenantName={tenant.name}
                    onSave={deactivate}
                />
                <ConfirmDialog
                    {...dialogProps("reactivate")}
                    returnFocusTo={titleRef}
                    tone="info"
                    title="Reactivate tenant?"
                    description={`Users at ${tenant.name} will be able to access CareConnect again.`}
                    confirmLabel="Reactivate tenant"
                    onConfirm={reactivate}
                />
            </Can>
        </div>
    );
}
