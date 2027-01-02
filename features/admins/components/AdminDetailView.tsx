"use client";

import * as React from "react";
import { UserRoundCheckIcon } from "lucide-react";

import { ClashDialog, ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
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
import type { AdminFormInput } from "@/features/admins/hooks/useAdminFormController";
import type { RoleChoices } from "@/features/admins/hooks/useAdminRoles";
import { scheduledWord } from "@/features/admins/rules";
import type {
    AdminInvitation,
    AdminStatusInput,
    PlatformAdminDetail,
} from "@/features/admins/types";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { missing } from "@/features/billing/components/rateColumns";
import { Can } from "@/features/permissions/components/Can";
import { SettingsIcon } from "@/features/shell/icons";
import type { Portal } from "@/lib/api/types";
import { mustBeSaved } from "@/features/finance/lib/act";
import type { useClash } from "@/hooks/useClash";
import { formatDate, formatDateTime } from "@/lib/format";
import type { SaveResult } from "@/lib/saving";
import { useAppSelector } from "@/redux/hook";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Settings", href: "/admins", icon: SettingsIcon },
    { label: "Admin", href: "/admins" },
    { label: "Admin detail" },
];

type AdminDialogName =
    | "edit"
    | "suspend"
    | "deactivate"
    | "reactivate"
    | "cancel-change"
    | "cancel-invite";

/**
 * What can be done to an admin. Each takes the admin as they were when the
 * dialog opened (`seen`), and tells the person how it went. `close` is for an
 * action that no longer applies. The ones without a result throw when nothing
 * was saved, which keeps their question open.
 */
export type AdminActions = {
    edit: (
        seen: PlatformAdminDetail,
        input: AdminFormInput,
        form: {
            /** Starts the form again from a newer copy of the admin. */
            reload: (now: PlatformAdminDetail) => void;
            close: () => void;
        },
    ) => Promise<SaveResult>;
    changeStatus: (
        seen: PlatformAdminDetail,
        input: AdminStatusInput,
        close: () => void,
    ) => Promise<SaveResult>;
    cancelScheduled: (
        seen: PlatformAdminDetail,
        close: () => void,
    ) => Promise<void>;
    resend: (seen: PlatformAdminDetail) => Promise<void>;
    cancelInvite: (
        seen: PlatformAdminDetail,
        close: () => void,
    ) => Promise<void>;
};

/**
 * One admin (spec 0028), as both portals show them: their account, access and
 * the actions their status allows. Platform Figma nodes: 4604:139432 pending,
 * 4636:147562 active. Tenant: 4642:173469 and 4642:173545.
 */
export function AdminDetailView({
    portal,
    detail,
    roles,
    actions,
    clash,
}: {
    portal: Portal;
    detail: PlatformAdminDetail;
    roles: RoleChoices;
    actions: AdminActions;
    /** Asks what to do when someone else changed the admin being edited. */
    clash?: ReturnType<typeof useClash>["dialog"];
}) {
    const { admin } = detail;
    // The server refuses a change to your own status (`CANNOT_CHANGE_SELF`).
    const isSelf = useAppSelector(selectUser)?.id === admin.id;
    const name = adminName(admin);
    const [dialog, setDialog] = React.useState<AdminDialogName | null>(null);
    // The admin as they were when the dialog opened, to compare with.
    const [seen, setSeen] = React.useState(detail);
    const [resending, setResending] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const openDialog = (which: AdminDialogName) => {
        setSeen(detail);
        setDialog(which);
    };
    const close = () => setDialog(null);
    /** What every dialog here takes. */
    const dialogProps = (which: AdminDialogName) => ({
        open: dialog === which,
        onOpenChange: (open: boolean) => setDialog(open ? which : null),
    });
    const seenName = adminName(seen.admin);
    const planned = seen.scheduledStatus;

    const resend = async () => {
        setResending(true);
        await actions.resend(detail);
        setResending(false);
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
                        {[admin.adminId, admin.roleName, admin.email]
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
                                            openDialog("cancel-invite")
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
                                        onClick={() => openDialog("edit")}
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
                                            onChoose={openDialog}
                                        />
                                    )}
                                </>
                            )}
                        </div>
                    </Can>
                }
            />

            {detail.invitation && (
                <InvitationNotice invitation={detail.invitation} />
            )}
            {detail.scheduledStatus && (
                <Alert
                    tone="warning"
                    title={`${scheduledWord(detail.scheduledStatus.status)} scheduled for ${detail.scheduledStatus.effectiveDate ? formatDate(detail.scheduledStatus.effectiveDate) : "a date that is not recorded"}`}
                    action={
                        <Can permission="ACCESS_MANAGEMENT.configure">
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => openDialog("cancel-change")}
                            >
                                Cancel change
                            </Button>
                        </Can>
                    }
                >
                    {[
                        `Reason: ${detail.scheduledStatus.reason || "not recorded"}.`,
                        detail.scheduledStatus.createdByName &&
                            `Scheduled by ${detail.scheduledStatus.createdByName}.`,
                    ]
                        .filter(Boolean)
                        .join(" ")}
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <DetailCard title="Account information">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Full name">{admin.fullName}</Field>
                        <Field label="Admin ID">{admin.adminId}</Field>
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
                    roles={roles}
                    {...dialogProps("edit")}
                    returnFocusTo={titleRef}
                    admin={{
                        fullName:
                            seen.admin.fullName ??
                            (portal === "TENANT" ? seenName : ""),
                        email: seen.admin.email ?? "",
                        roleId: seen.admin.roleId,
                        roleName: seen.admin.roleName,
                    }}
                    onSave={input =>
                        actions.edit(seen, input, { reload: setSeen, close })
                    }
                    after={clash && <ClashDialog {...clash} />}
                />
                <AdminStatusDialog
                    {...dialogProps("suspend")}
                    returnFocusTo={titleRef}
                    action="suspend"
                    scheduled={planned}
                    onSave={input =>
                        actions.changeStatus(
                            seen,
                            { ...input, status: "SUSPENDED" },
                            close,
                        )
                    }
                />
                <AdminStatusDialog
                    {...dialogProps("deactivate")}
                    returnFocusTo={titleRef}
                    action="deactivate"
                    scheduled={planned}
                    onSave={input =>
                        actions.changeStatus(
                            seen,
                            { ...input, status: "DEACTIVATED" },
                            close,
                        )
                    }
                />
                <ConfirmDialog
                    {...dialogProps("reactivate")}
                    returnFocusTo={titleRef}
                    tone="info"
                    title="Reactivate admin?"
                    description={`${seenName} will be able to sign in to the CareConnect platform again.`}
                    confirmLabel="Reactivate"
                    onConfirm={async () =>
                        mustBeSaved(
                            await actions.changeStatus(
                                seen,
                                { status: "ACTIVE" },
                                close,
                            ),
                        )
                    }
                />
                <ConfirmDialog
                    {...dialogProps("cancel-change")}
                    returnFocusTo={titleRef}
                    tone="warning"
                    title={`Cancel the scheduled ${planned ? scheduledWord(planned.status).toLowerCase() : "change"}?`}
                    description={`${seenName}’s access stays as it is now.`}
                    confirmLabel="Yes, Cancel Change"
                    onConfirm={() => actions.cancelScheduled(seen, close)}
                />
                <ConfirmDialog
                    {...dialogProps("cancel-invite")}
                    returnFocusTo={titleRef}
                    tone="danger"
                    title="Cancel invitation?"
                    description={`The invitation link sent to ${seen.admin.email ?? seenName} stops working, and ${seenName} is removed from the list.`}
                    confirmLabel="Cancel Invitation"
                    onConfirm={() => actions.cancelInvite(seen, close)}
                />
            </Can>
        </div>
    );
}

/** Whether the invitation link still works, and until when. */
function InvitationNotice({ invitation }: { invitation: AdminInvitation }) {
    const { expired, expiresAt } = invitation;
    return expired ? (
        <Alert tone="warning" title="This invitation has expired">
            {`${expiresAt ? `It expired on ${formatDateTime(expiresAt)}. ` : ""}Resend it to give them a new link.`}
        </Alert>
    ) : (
        <Alert tone="info" title="Invitation sent">
            {expiresAt
                ? `It expires on ${formatDateTime(expiresAt)}.`
                : "Expiry not recorded."}
        </Alert>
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
