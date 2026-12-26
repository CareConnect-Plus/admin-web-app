"use client";

import * as React from "react";
import { notFound, useRouter } from "next/navigation";
import {
    CircleXIcon,
    EllipsisVerticalIcon,
    PencilIcon,
    SendIcon,
    UserRoundCheckIcon,
    UserRoundMinusIcon,
    UserRoundXIcon,
} from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { wait } from "@/features/clinical/components/ClinicalBits";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { CertificatesTab } from "@/features/staff/components/detail/CertificatesTab";
import { CompetenciesTab } from "@/features/staff/components/detail/CompetenciesTab";
import { OverviewTab } from "@/features/staff/components/detail/OverviewTab";
import { StaffStatusDialog } from "@/features/staff/components/detail/StaffStatusDialog";
import { WalletTab } from "@/features/staff/components/detail/WalletTab";
import { StaffFormDialog } from "@/features/staff/components/StaffFormDialog";
import { staffBreadcrumb } from "@/features/staff/components/StaffBits";
import { STAFF_STATUS } from "@/features/staff/components/staffStatus";
import type { StaffStatusInput } from "@/features/staff/hooks/useStaffStatusController";
import { STAFF_ROLES, isCareRole } from "@/features/staff/stubs/catalog";
import {
    findStaff,
    type AuditEntry,
    type StaffMember,
} from "@/features/staff/stubs/staff";
import { findStaffType } from "@/features/staff/stubs/staffTypes";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = staffBreadcrumb(
    { label: "Staff", href: "/staff" },
    "Staff detail",
);

const TABS = [
    { value: "overview", label: "Overview" },
    { value: "competencies", label: "Competencies" },
    { value: "certificates", label: "Certificates" },
    { value: "wallet", label: "Wallets & Payouts" },
] as const;

const tabParam = parseAsStringLiteral(TABS.map(tab => tab.value)).withDefault(
    "overview",
);

type Dialog =
    "edit" | "suspend" | "deactivate" | "reinstate" | "cancel-invite" | null;

/** STUB: the audit entry the server will record for an action. */
const entry = (title: string, detail: string): AuditEntry => ({
    title,
    detail,
    at: new Date().toISOString(),
    by: "By: you", // STUB: the signed in admin's name
});

/**
 * One staff member's profile (spec 0012): the four tabs, Edit, and the
 * actions their status allows. UI only: every change is kept on this page.
 */
export function StaffDetailScreen({ staffId }: { staffId: string }) {
    const initial = findStaff(staffId); // STUB: becomes the staff query
    if (!initial) notFound();
    return (
        <React.Suspense>
            <StaffDetail initial={initial} />
        </React.Suspense>
    );
}

function StaffDetail({ initial }: { initial: StaffMember }) {
    const router = useRouter();
    // STUB: the server's record after each action, kept locally.
    const [person, setPerson] = React.useState(initial);
    const [tab, setTab] = useQueryState("tab", tabParam);
    const [dialog, setDialog] = React.useState<Dialog>(null);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const update = (patch: Partial<StaffMember>, audit?: AuditEntry) =>
        setPerson(current => ({
            ...current,
            ...patch,
            audit: audit ? [audit, ...current.audit] : current.audit,
        }));

    const changeStatus = async (
        status: StaffMember["status"],
        input: StaffStatusInput,
    ) => {
        await wait(600); // STUB: becomes the suspend or deactivate mutation
        const verb = status === "SUSPENDED" ? "suspended" : "deactivated";
        update(
            { status },
            entry(
                `Staff ${verb}`,
                `${input.reason}, from ${formatDate(input.effectiveDate)}`,
            ),
        );
        if (status === "SUSPENDED") {
            notify.success(
                "Staff suspended successfully",
                "This staff member can no longer be assigned to new visits. Upcoming visits have been flagged for reassignment.",
            );
        } else {
            notify.success(
                "Staff deactivated successfully",
                "This staff member is no longer eligible for visit assignments.",
            );
        }
    };

    const subtitle = [
        person.code,
        isCareRole(person.role)
            ? (findStaffType(person.staffTypeId)?.name ??
              STAFF_ROLES[person.role])
            : STAFF_ROLES[person.role],
        person.email,
    ].join(" · ");

    const open = (next: Dialog) => () => setDialog(next);

    const menuItems =
        person.status === "INVITED"
            ? [
                  {
                      label: "Resend Invitation",
                      icon: SendIcon,
                      onClick: () => {
                          // STUB: becomes the resend invitation mutation.
                          update(
                              {},
                              entry("Invitation resent", `To ${person.email}`),
                          );
                          notify.success(
                              "Invitation resent",
                              `A new invitation link has been sent to ${person.email}.`,
                          );
                      },
                  },
                  {
                      label: "Cancel Invitation",
                      icon: CircleXIcon,
                      onClick: open("cancel-invite"),
                  },
              ]
            : person.status === "SUSPENDED"
              ? [
                    {
                        label: "Reinstate",
                        icon: UserRoundCheckIcon,
                        onClick: open("reinstate"),
                    },
                    {
                        label: "Deactivate",
                        icon: UserRoundXIcon,
                        onClick: open("deactivate"),
                    },
                ]
              : person.status === "DEACTIVATED"
                ? []
                : [
                      {
                          label: "Suspend",
                          icon: UserRoundMinusIcon,
                          onClick: open("suspend"),
                      },
                      {
                          label: "Deactivate",
                          icon: UserRoundXIcon,
                          onClick: open("deactivate"),
                      },
                  ];

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={person.fullName}
                titleRef={titleRef}
                titleAddon={
                    <StatusBadge status={person.status} styles={STAFF_STATUS} />
                }
                description={subtitle}
                breadcrumb={BREADCRUMB}
                actions={
                    <Can permission="CARE_STAFF.write">
                        <Button size="lg" onClick={open("edit")}>
                            <PencilIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Edit
                        </Button>
                        {menuItems.length > 0 && (
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            variant="secondary"
                                            size="lg"
                                            className="w-11 px-0"
                                            aria-label="More actions"
                                        >
                                            <EllipsisVerticalIcon aria-hidden="true" />
                                        </Button>
                                    }
                                />
                                <DropdownMenuContent align="end">
                                    {menuItems.map(item => (
                                        <DropdownMenuItem
                                            key={item.label}
                                            onClick={item.onClick}
                                        >
                                            <item.icon
                                                aria-hidden="true"
                                                className="text-muted-foreground size-5"
                                            />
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
                <TabsList variant="pill" aria-label="Staff profile sections">
                    {TABS.map(item => (
                        <TabsTrigger key={item.value} value={item.value}>
                            {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <TabsContent value="overview">
                    <OverviewTab person={person} />
                </TabsContent>
                <TabsContent value="competencies">
                    <CompetenciesTab person={person} />
                </TabsContent>
                <TabsContent value="certificates">
                    <CertificatesTab person={person} />
                </TabsContent>
                <TabsContent value="wallet">
                    <WalletTab
                        person={person}
                        onChange={patch => update(patch)}
                    />
                </TabsContent>
            </Tabs>

            <StaffFormDialog
                mode="edit"
                open={dialog === "edit"}
                onOpenChange={next => setDialog(next ? "edit" : null)}
                initialValues={{
                    fullName: person.fullName,
                    email: person.email,
                    role: person.role,
                    staffTypeId: person.staffTypeId,
                    supervisorId: person.supervisorId,
                    payBandId: person.payBandId,
                    startDate: person.startDate,
                }}
                onSave={async input => {
                    await wait(600); // STUB: becomes the update staff mutation
                    update(input, entry("Profile updated", "Details edited"));
                    notify.success(
                        "Staff details updated",
                        `${input.fullName}’s profile has been saved.`,
                    );
                }}
            />
            <StaffStatusDialog
                action="suspend"
                open={dialog === "suspend"}
                onOpenChange={next => setDialog(next ? "suspend" : null)}
                onSave={input => changeStatus("SUSPENDED", input)}
            />
            <StaffStatusDialog
                action="deactivate"
                open={dialog === "deactivate"}
                onOpenChange={next => setDialog(next ? "deactivate" : null)}
                onSave={input => changeStatus("DEACTIVATED", input)}
            />
            <ConfirmDialog
                open={dialog === "reinstate"}
                onOpenChange={next => setDialog(next ? "reinstate" : null)}
                tone="info"
                title="Reinstate staff?"
                description={`${person.fullName} can be assigned to new visits again.`}
                confirmLabel="Reinstate"
                returnFocusTo={titleRef}
                onConfirm={async () => {
                    await wait(600); // STUB: becomes the reinstate mutation
                    update(
                        { status: "ACTIVE" },
                        entry("Staff reinstated", "Suspension lifted"),
                    );
                    notify.success(
                        "Staff reinstated",
                        `${person.fullName} can be assigned to visits again.`,
                    );
                }}
            />
            <ConfirmDialog
                open={dialog === "cancel-invite"}
                onOpenChange={next => setDialog(next ? "cancel-invite" : null)}
                tone="danger"
                title="Cancel invitation?"
                description={`The invitation link sent to ${person.email} stops working, and ${person.fullName} is removed from your staff.`}
                confirmLabel="Cancel Invitation"
                returnFocusTo={titleRef}
                onConfirm={async () => {
                    await wait(600); // STUB: becomes the cancel invitation mutation
                    notify.success(
                        "Invitation cancelled",
                        `${person.fullName} has been removed from your staff.`,
                    );
                    router.push("/staff");
                }}
            />
        </div>
    );
}
