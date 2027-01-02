"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
    CircleXIcon,
    EllipsisVerticalIcon,
    PencilIcon,
    SendIcon,
    UserRoundCheckIcon,
    UserRoundMinusIcon,
    UserRoundXIcon,
    type LucideIcon,
} from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { DisabledReason } from "@/components/patterns/disabled-reason";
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
import { StateBadge } from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { styleOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { staffQueries } from "@/features/staff/api/staffQueries";
import { CertificatesTab } from "@/features/staff/components/detail/CertificatesTab";
import { CompetenciesTab } from "@/features/staff/components/detail/CompetenciesTab";
import { OverviewTab } from "@/features/staff/components/detail/OverviewTab";
import { StaffBanners } from "@/features/staff/components/detail/StaffBanners";
import { StaffStatusDialog } from "@/features/staff/components/detail/StaffStatusDialog";
import { WalletTab } from "@/features/staff/components/detail/WalletTab";
import { staffBreadcrumb } from "@/features/staff/components/StaffBits";
import { EditStaffDialog } from "@/features/staff/components/StaffFormDialog";
import { STAFF_STATUS } from "@/features/staff/components/staffStatus";
import { useStaffActions } from "@/features/staff/hooks/useStaffActions";
import { canBeEdited } from "@/features/staff/lib/act";
import {
    isCarer,
    roleLabel,
    staffName,
} from "@/features/staff/lib/staffRecords";
import type { StaffDetail } from "@/features/staff/types";
import { formatDate } from "@/lib/format";

const BREADCRUMB = staffBreadcrumb(
    { label: "Staff", href: "/staff" },
    "Staff detail",
);

const TABS = [
    { value: "overview", label: "Overview", Panel: OverviewTab },
    { value: "competencies", label: "Competencies", Panel: CompetenciesTab },
    { value: "certificates", label: "Certificates", Panel: CertificatesTab },
    { value: "wallet", label: "Wallets & Payouts", Panel: WalletTab },
] as const;
const tabParam = parseAsStringLiteral(TABS.map(tab => tab.value)).withDefault(
    "overview",
);

type Action =
    | "edit"
    | "suspend"
    | "deactivate"
    | "reinstate"
    | "cancel-change"
    | "cancel-invitation";

/** One person's profile (spec 0012): the tabs, Edit, and what their status allows. */
export function StaffDetailScreen({ staffId }: { staffId: string }) {
    const query = useQuery(staffQueries.detail(staffId));
    return (
        <RecordPage query={query} label="this staff member">
            {person => (
                <React.Suspense>
                    <Profile person={person} />
                </React.Suspense>
            )}
        </RecordPage>
    );
}

function Profile({ person }: { person: StaffDetail }) {
    const { staff } = person;
    const [urlTab, setTab] = useQueryState("tab", tabParam);
    const [action, setAction] = React.useState<Action | null>(null);
    // The person as they were when the dialog opened, to compare with (AC-5).
    const [seen, setSeen] = React.useState(person);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const close = () => setAction(null);
    const open = (next: Action) => {
        setSeen(person);
        setAction(next);
    };
    const actions = useStaffActions(staff.id, close);
    const dialog = (name: Action) => ({
        open: action === name,
        onOpenChange: (next: boolean) => !next && close(),
    });

    const tabs = TABS.filter(
        ({ value }) => value !== "wallet" || isCarer(person),
    );
    const tab = tabs.some(({ value }) => value === urlTab)
        ? urlTab
        : "overview";
    const seenName = staffName(seen.staff);
    const change = seen.statusChange?.scheduled ? seen.statusChange : null;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={staffName(staff)}
                titleRef={titleRef}
                titleAddon={
                    <StateBadge styles={STAFF_STATUS} value={staff.status} />
                }
                description={[
                    staff.staffTypeName ||
                        (staff.role && roleLabel(staff.role)),
                    staff.email,
                ]
                    .filter(Boolean)
                    .join(" · ")}
                breadcrumb={BREADCRUMB}
                actions={
                    staff.status !== "DEACTIVATED" && (
                        <Can permission="CARE_STAFF.write">
                            <EditButton
                                person={person}
                                onClick={() => open("edit")}
                            />
                            <ActionsMenu
                                person={person}
                                resendBusy={actions.resendBusy}
                                onResend={() => void actions.resend(person)}
                                onOpen={open}
                            />
                        </Can>
                    )
                }
            />

            <StaffBanners
                person={person}
                onCancelChange={() => open("cancel-change")}
            />

            <Tabs
                value={tab}
                onValueChange={value => void setTab(value as typeof tab)}
                className="gap-6"
            >
                <TabsList
                    variant="pill"
                    aria-label="Staff profile sections"
                    className="max-w-full justify-start overflow-x-auto overflow-y-hidden"
                >
                    {tabs.map(item => (
                        <TabsTrigger key={item.value} value={item.value}>
                            {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {tabs.map(({ value, Panel }) => (
                    <TabsContent key={value} value={value}>
                        <Panel person={person} />
                    </TabsContent>
                ))}
            </Tabs>

            <Can permission="CARE_STAFF.write">
                <EditStaffDialog
                    open={action === "edit"}
                    onOpenChange={next => !next && close()}
                    person={seen}
                />
                <StaffStatusDialog
                    {...dialog("suspend")}
                    returnFocusTo={titleRef}
                    action="suspend"
                    person={seen}
                    onSave={input => actions.suspend(seen, input)}
                />
                <StaffStatusDialog
                    {...dialog("deactivate")}
                    returnFocusTo={titleRef}
                    action="deactivate"
                    person={seen}
                    onSave={input => actions.deactivate(seen, input)}
                />
                <ConfirmDialog
                    {...dialog("reinstate")}
                    returnFocusTo={titleRef}
                    tone="info"
                    title={`Reinstate ${seenName}?`}
                    description={`This lifts the suspension, so they can sign in again.${change ? ` It also cancels the deactivation scheduled${change.effectiveOn ? ` for ${formatDate(change.effectiveOn)}` : ""}.` : ""}`}
                    confirmLabel="Reinstate"
                    onConfirm={() => actions.reactivate(seen)}
                />
                <ConfirmDialog
                    {...dialog("cancel-change")}
                    returnFocusTo={titleRef}
                    tone="warning"
                    title={`Cancel the scheduled ${change?.status === "SUSPENDED" ? "suspension" : "deactivation"}?`}
                    description={`${seenName} stays ${styleOf(STAFF_STATUS, seen.staff.status).label}. If the change has already happened, this restores their access.`}
                    confirmLabel="Yes, Cancel Change"
                    onConfirm={() => actions.reactivate(seen)}
                />
                <ConfirmDialog
                    {...dialog("cancel-invitation")}
                    returnFocusTo={titleRef}
                    tone="danger"
                    title="Cancel this invitation?"
                    description={`The link sent to ${seen.staff.email || seenName} stops working, and ${seenName} leaves your staff list.`}
                    confirmLabel="Yes, Cancel Invitation"
                    onConfirm={() => actions.cancelInvitation(seen)}
                />
            </Can>
        </div>
    );
}

function EditButton({
    person,
    onClick,
}: {
    person: StaffDetail;
    onClick: () => void;
}) {
    const allowed = canBeEdited(person);
    const edit = (
        <Button size="lg" onClick={allowed ? onClick : undefined}>
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            Edit
        </Button>
    );
    return allowed ? (
        edit
    ) : (
        <DisabledReason reason="This record has no email or role, so it cannot be saved">
            {edit}
        </DisabledReason>
    );
}

type Item = {
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    disabled?: boolean;
};

/** What their status allows. Nothing while a change is already scheduled. */
function ActionsMenu({
    person,
    resendBusy,
    onResend,
    onOpen,
}: {
    person: StaffDetail;
    resendBusy: boolean;
    onResend: () => void;
    onOpen: (action: Action) => void;
}) {
    const scheduled = Boolean(person.statusChange?.scheduled);
    const suspend: Item = {
        label: "Suspend",
        icon: UserRoundMinusIcon,
        onClick: () => onOpen("suspend"),
    };
    const deactivate: Item = {
        label: "Deactivate",
        icon: UserRoundXIcon,
        onClick: () => onOpen("deactivate"),
    };
    const items: Item[] =
        {
            INVITED: [
                {
                    label: "Resend invitation",
                    icon: SendIcon,
                    onClick: onResend,
                    disabled: resendBusy,
                },
                {
                    label: "Cancel invitation",
                    icon: CircleXIcon,
                    onClick: () => onOpen("cancel-invitation"),
                },
            ],
            PENDING_VERIFICATION: scheduled ? [] : [suspend, deactivate],
            ACTIVE: scheduled ? [] : [suspend, deactivate],
            SUSPENDED: [
                {
                    label: "Reinstate",
                    icon: UserRoundCheckIcon,
                    onClick: () => onOpen("reinstate"),
                },
                ...(scheduled ? [] : [deactivate]),
            ],
            DEACTIVATED: [],
        }[person.staff.status] ?? []; // A status this app does not know.
    if (items.length === 0) return null;
    return (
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
                {items.map(({ label, icon: Icon, onClick, disabled }) => (
                    <DropdownMenuItem
                        key={label}
                        disabled={disabled}
                        onClick={onClick}
                    >
                        <Icon
                            aria-hidden="true"
                            className="text-muted-foreground size-5"
                        />
                        {label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
