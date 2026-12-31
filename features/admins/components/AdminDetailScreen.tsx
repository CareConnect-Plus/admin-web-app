"use client";

import * as React from "react";
import { notFound, useRouter } from "next/navigation";
import { UserRoundCheckIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { adminName } from "@/features/admins/adminStatus";
import {
    AdminFormDialog,
    AdminStatusDialog,
} from "@/features/admins/components/AdminDialogs";
import { AdminStatusBadge } from "@/features/admins/components/AdminStatusBadge";
import {
    CancelIcon,
    DeactivateIcon,
    EditIcon,
    MoreIcon,
    SendIcon,
    SuspendIcon,
} from "@/features/admins/icons";
import {
    cancelInviteStub,
    changeAdminRoleStub,
    changeAdminStatusStub,
    resendInviteStub,
    useAdminsStub,
} from "@/features/admins/stubs/admins";
import type { PlatformAdminDetail } from "@/features/admins/types";
import { selectPortal, selectUser } from "@/features/auth/reducer/authSlice";
import { missing } from "@/features/billing/components/rateColumns";
import { Can } from "@/features/permissions/components/Can";
import { SettingsIcon } from "@/features/shell/icons";
import type { Portal } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Settings", href: "/admins", icon: SettingsIcon },
    { label: "Admin", href: "/admins" },
    { label: "Admin detail" },
];

type AdminDialogName =
    "edit" | "suspend" | "deactivate" | "reactivate" | "cancel-invite";

/**
 * One admin of the signed in admin's portal (spec 0028): their account, access
 * and the actions their status allows. Platform Figma nodes: 4604:139432
 * pending, 4636:147562 active. Tenant: 4642:173469 and 4642:173545. UI only.
 */
export function AdminDetailScreen({ adminId }: { adminId: string }) {
    const portal = useAppSelector(selectPortal);
    return portal && <AdminLoader portal={portal} adminId={adminId} />;
}

function AdminLoader({ portal, adminId }: { portal: Portal; adminId: string }) {
    const router = useRouter();
    // Cancelling an invitation removes this admin while the list opens.
    const [leaving, setLeaving] = React.useState(false);
    const detail = useAdminsStub(portal).find(d => d.admin.id === adminId); // STUB: becomes the admin detail query
    // Each portal has its own list, so the other portal's admin is not found.
    if (!detail) {
        if (leaving) return null;
        notFound();
    }

    return (
        <AdminDetail
            portal={portal}
            detail={detail}
            onCancelInvite={async () => {
                setLeaving(true);
                await cancelInviteStub(portal, adminId); // STUB: becomes the cancel invitation mutation
                notify.success(
                    "Invitation cancelled",
                    `${adminName(detail.admin)} can no longer use the invitation link.`,
                );
                router.push("/admins");
            }}
        />
    );
}

function AdminDetail({
    portal,
    detail,
    onCancelInvite,
}: {
    portal: Portal;
    detail: PlatformAdminDetail;
    onCancelInvite: () => Promise<void>;
}) {
    const { admin } = detail;
    // The server refuses a change to your own status (`CANNOT_CHANGE_SELF`).
    const isSelf = useAppSelector(selectUser)?.id === admin.id;
    const name = adminName(admin);
    const [dialog, setDialog] = React.useState<AdminDialogName | null>(null);
    const [resending, setResending] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    /** What every dialog here takes. */
    const dialogProps = (which: AdminDialogName) => ({
        open: dialog === which,
        onOpenChange: (open: boolean) => setDialog(open ? which : null),
    });

    const resend = async () => {
        setResending(true);
        await resendInviteStub(); // STUB: becomes the resend invitation mutation
        setResending(false);
        notify.success(
            "Invitation resent",
            "A new invitation link has been sent to their email address.",
        );
    };

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                titleRef={titleRef}
                className="[&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center [&>div>div:first-child]:gap-1.75 [&>div>div:first-child>div]:gap-2.5 [&>div>div:last-child]:max-w-full"
                breadcrumb={BREADCRUMB}
                title={name}
                titleAddon={<AdminStatusBadge status={admin.status} />}
                description={
                    <span className="block text-base leading-[normal]">
                        {[detail.reference, admin.roleName, admin.email]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                }
                actions={
                    <Can permission="ACCESS_MANAGEMENT.configure">
                        <div className="flex flex-wrap items-center gap-4 empty:hidden">
                            {admin.status === "INVITED" && (
                                <>
                                    <Button
                                        variant="secondary"
                                        size="lg"
                                        className="gap-2 px-2.75 font-semibold"
                                        onClick={() =>
                                            setDialog("cancel-invite")
                                        }
                                    >
                                        <CancelIcon
                                            data-icon="inline-start"
                                            className="text-muted-foreground size-5"
                                        />
                                        Cancel Invitation
                                    </Button>
                                    <Button
                                        size="lg"
                                        className="gap-2 text-base font-semibold"
                                        loading={resending}
                                        onClick={resend}
                                    >
                                        <SendIcon
                                            data-icon="inline-start"
                                            className="size-6"
                                        />
                                        Resend Invitation
                                    </Button>
                                </>
                            )}
                            {(admin.status === "ACTIVE" ||
                                admin.status === "SUSPENDED") && (
                                <>
                                    <Button
                                        size="lg"
                                        className="gap-2 text-base font-semibold"
                                        onClick={() => setDialog("edit")}
                                    >
                                        <EditIcon
                                            data-icon="inline-start"
                                            className="size-6"
                                        />
                                        Edit
                                    </Button>
                                    {!isSelf && (
                                        <ActionsMenu
                                            suspended={
                                                admin.status === "SUSPENDED"
                                            }
                                            onChoose={setDialog}
                                        />
                                    )}
                                </>
                            )}
                        </div>
                    </Can>
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <DetailCard title="Account information">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Full name">{admin.fullName}</Field>
                        <Field label="Admin ID">{detail.reference}</Field>
                        <Field label="Email address">{admin.email}</Field>
                        <Field label="Role">{admin.roleName}</Field>
                        <Field label="Date created">
                            <time dateTime={admin.createdAt}>
                                {formatDate(admin.createdAt)}
                            </time>
                        </Field>
                        <Field label="Invited by">
                            {detail.invitedBy && (
                                <span className="flex items-center gap-2">
                                    <Avatar
                                        name={detail.invitedBy.name}
                                        src={detail.invitedBy.avatarUrl}
                                        size="xs"
                                        decorative
                                        className="text-[0.625rem]"
                                    />
                                    <span className="min-w-0">
                                        {detail.invitedBy.name}
                                    </span>
                                </span>
                            )}
                        </Field>
                    </dl>
                </DetailCard>
                <DetailCard title="Access & Security">
                    {/* The Figma leaves 24px after the first field, 20px after the second. */}
                    <dl className="flex flex-col gap-5 [&>div:first-child]:mb-1">
                        <Field label="MFA status">
                            {detail.mfaEnabled ? "Enabled" : "Not set up"}
                        </Field>
                        <Field label="Last login">
                            {admin.lastLoginAt ? (
                                <time dateTime={admin.lastLoginAt}>
                                    {formatDate(admin.lastLoginAt)}
                                </time>
                            ) : (
                                "Never"
                            )}
                        </Field>
                        <Field label="Active sessions">
                            {detail.activeSessions === 0
                                ? "None"
                                : `${detail.activeSessions} ${detail.activeSessions === 1 ? "Session" : "Sessions"}`}
                        </Field>
                    </dl>
                </DetailCard>
            </div>

            <Can permission="ACCESS_MANAGEMENT.configure">
                <AdminFormDialog
                    portal={portal}
                    {...dialogProps("edit")}
                    returnFocusTo={titleRef}
                    admin={{
                        fullName: name,
                        email: admin.email ?? "",
                        roleId: admin.roleId,
                    }}
                    onSave={async ({ roleId }) => {
                        await changeAdminRoleStub(portal, admin.id, roleId); // STUB: becomes the change role mutation
                        notify.success(
                            "Admin updated successfully",
                            "The admin’s role and access have been changed.",
                        );
                    }}
                />
                <AdminStatusDialog
                    {...dialogProps("suspend")}
                    returnFocusTo={titleRef}
                    action="suspend"
                    onSave={async () => {
                        await changeAdminStatusStub(
                            portal,
                            admin.id,
                            "SUSPENDED",
                        ); // STUB: becomes the status mutation, with the form's values
                        notify.success(
                            "Admin suspended successfully",
                            "The admin’s access to the CareConnect platform has been temporarily restricted.",
                        );
                    }}
                />
                <AdminStatusDialog
                    {...dialogProps("deactivate")}
                    returnFocusTo={titleRef}
                    action="deactivate"
                    onSave={async () => {
                        await changeAdminStatusStub(
                            portal,
                            admin.id,
                            "DEACTIVATED",
                        ); // STUB: becomes the status mutation, with the form's values
                        notify.success(
                            "Admin deactivated successfully",
                            "The admin’s access has been permanently revoked. Their account history remains available for audit purposes.",
                        );
                    }}
                />
                <ConfirmDialog
                    {...dialogProps("reactivate")}
                    returnFocusTo={titleRef}
                    tone="info"
                    title="Reactivate admin?"
                    description={`${name} will be able to sign in to the CareConnect platform again.`}
                    confirmLabel="Reactivate"
                    onConfirm={async () => {
                        await changeAdminStatusStub(portal, admin.id, "ACTIVE"); // STUB: becomes the status mutation
                        notify.success(
                            "Admin reactivated successfully",
                            "The admin can access the CareConnect platform again.",
                        );
                    }}
                />
                <ConfirmDialog
                    {...dialogProps("cancel-invite")}
                    returnFocusTo={titleRef}
                    tone="danger"
                    title="Cancel invitation?"
                    description={`The invitation link sent to ${admin.email ?? name} stops working, and ${name} is removed from the list.`}
                    confirmLabel="Cancel Invitation"
                    onConfirm={onCancelInvite}
                />
            </Can>
        </div>
    );
}

/** Figma "Admin action - Menu" (node 4636:147863). A suspended admin can come back. */
function ActionsMenu({
    suspended,
    onChoose,
}: {
    suspended: boolean;
    onChoose: (dialog: AdminDialogName) => void;
}) {
    const itemClass = "min-h-10 rounded-sm px-2 font-semibold";
    const iconClass = "text-muted-foreground size-5";
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        variant="secondary"
                        size="lg"
                        className="px-2"
                        aria-label="More actions"
                    >
                        <MoreIcon className="text-muted-foreground size-5" />
                    </Button>
                }
            />
            <DropdownMenuContent
                align="end"
                className="w-87.5 gap-0.5 rounded-md px-1.5 py-1"
            >
                {suspended ? (
                    <DropdownMenuItem
                        className={itemClass}
                        onClick={() => onChoose("reactivate")}
                    >
                        <UserRoundCheckIcon
                            aria-hidden="true"
                            className={iconClass}
                        />
                        Reactivate admin
                    </DropdownMenuItem>
                ) : (
                    <DropdownMenuItem
                        className={itemClass}
                        onClick={() => onChoose("suspend")}
                    >
                        <SuspendIcon className={iconClass} />
                        Suspend admin
                    </DropdownMenuItem>
                )}
                <DropdownMenuItem
                    className={itemClass}
                    onClick={() => onChoose("deactivate")}
                >
                    <DeactivateIcon className={iconClass} />
                    Deactivate admin
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** A label over its value, at this Figma's 14px and 16px. */
function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <dt className="text-muted-foreground text-sm leading-4.5">
                {label}
            </dt>
            <dd className="text-foreground text-base leading-5.25 font-medium break-words">
                {children || missing}
            </dd>
        </div>
    );
}

/** A Figma detail card: 8px corners, no shadow, 24px padding with its border. */
function DetailCard({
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
            className="border-border bg-card flex min-w-0 flex-col gap-5 rounded-md border p-5.75"
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-bold"
            >
                {title}
            </h2>
            {children}
        </section>
    );
}
