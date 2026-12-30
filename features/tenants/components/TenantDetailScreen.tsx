"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { PencilIcon } from "@/features/notification-templates/icons";
import { Can } from "@/features/permissions/components/Can";
import {
    CalendarAltIcon,
    SettingsIcon,
    UserGroupIcon,
} from "@/features/shell/icons";
import { OverviewTab } from "@/features/tenants/components/OverviewTab";
import { RenewalTab } from "@/features/tenants/components/RenewalTab";
import { SubscriptionSheet } from "@/features/tenants/components/SubscriptionSheet";
import { SubscriptionTab } from "@/features/tenants/components/SubscriptionTab";
import { TenantStatusBadge } from "@/features/tenants/components/TenantBits";
import {
    EndAccessDialog,
    ExtendRenewalDialog,
} from "@/features/tenants/components/TenantDialogs";
import {
    DotsVerticalIcon,
    UserCrossIcon,
    UserRemoveIcon,
} from "@/features/tenants/icons";
import {
    endAccessStub,
    extendRenewalStub,
    reactivateTenantStub,
    saveSubscriptionStub,
    useTenantsStub,
} from "@/features/tenants/stubs/tenants";
import { hostOf, organizationTypeLabel } from "@/features/tenants/tenantLabels";
import type {
    ExtendRenewalInput,
    SubscriptionInput,
    TenantRecord,
    TenantStatusInput,
} from "@/features/tenants/types";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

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
    "configure" | "extend" | "suspend" | "deactivate" | "reactivate" | null;

/**
 * One tenant (spec 0029, Figma nodes 4604:118085, 4604:118207 and
 * 4604:118320): its three tabs, Edit, and the menu its status allows. UI only.
 * Reads the URL, so it sits inside Suspense.
 */
export function TenantDetailScreen({ tenantId }: { tenantId: string }) {
    const record = useTenantsStub().find(r => r.tenant.id === tenantId); // STUB: becomes the tenant detail and subscription queries
    if (!record) notFound();
    return <TenantDetailView record={record} />;
}

function TenantDetailView({ record }: { record: TenantRecord }) {
    const { tenant } = record;
    const user = useAppSelector(selectUser);
    const by = user?.fullName ?? "Platform admin";
    const [tab, setTab] = useQueryState("tab", tabParam);
    const [dialog, setDialog] = React.useState<Dialog>(null);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const dialogProps = (name: NonNullable<Dialog>) => ({
        open: dialog === name,
        onOpenChange: (open: boolean) => setDialog(open ? name : null),
    });

    const configure = async (input: SubscriptionInput) => {
        await saveSubscriptionStub(tenant.id, input, by); // STUB: becomes the edit subscription mutation
        notify.success(
            "Subscription configuration saved",
            `The limits, dates and features for ${tenant.name} are up to date.`,
        );
    };

    const extend = async (input: ExtendRenewalInput) => {
        await extendRenewalStub(tenant.id, input, by); // STUB: becomes the extend renewal mutation
        notify.success(
            "Renewal extended successfully",
            `The subscription for ${tenant.name} now renews on ${formatDate(input.renewalDate)}.`,
        );
    };

    const suspend = async (input: TenantStatusInput) => {
        await endAccessStub(tenant.id, "SUSPENDED", input); // STUB: becomes the suspend mutation
        notify.success(
            "Tenant suspended successfully",
            "The tenant's access has been restricted. Its data remains intact and accessible to authorized Super Admins.",
        );
    };

    const deactivate = async (input: TenantStatusInput) => {
        await endAccessStub(tenant.id, "DEACTIVATED", input); // STUB: becomes the deactivate mutation
        notify.success(
            "Tenant deactivated successfully",
            "The tenant's access has been revoked, and its data retention period has been initiated.",
        );
    };

    const reactivate = async () => {
        await reactivateTenantStub(tenant.id); // STUB: becomes the activate mutation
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
                        {/* Deactivating cannot be undone, so nothing is left to do. */}
                        {tenant.status !== "DEACTIVATED" && (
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
                                            onClick={() =>
                                                setDialog(item.dialog)
                                            }
                                        >
                                            <item.icon className="text-muted-foreground size-5" />
                                            {item.label}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </Can>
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
                    <OverviewTab record={record} />
                </TabsContent>
                <TabsContent value="subscription">
                    <SubscriptionTab record={record} />
                </TabsContent>
                <TabsContent value="renewal">
                    <RenewalTab record={record} />
                </TabsContent>
            </Tabs>

            <Can permission="TENANT_MANAGEMENT.write">
                <SubscriptionSheet
                    {...dialogProps("configure")}
                    returnFocusTo={titleRef}
                    record={record}
                    onSave={configure}
                />
                {tenant.renewalDate && (
                    <ExtendRenewalDialog
                        {...dialogProps("extend")}
                        returnFocusTo={titleRef}
                        renewalDate={tenant.renewalDate}
                        onSave={extend}
                    />
                )}
                <EndAccessDialog
                    {...dialogProps("suspend")}
                    returnFocusTo={titleRef}
                    action="suspend"
                    onSave={suspend}
                />
                <EndAccessDialog
                    {...dialogProps("deactivate")}
                    returnFocusTo={titleRef}
                    action="deactivate"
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
