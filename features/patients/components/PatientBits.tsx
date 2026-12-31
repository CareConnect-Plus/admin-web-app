"use client";

import * as React from "react";

import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { selectUser } from "@/features/auth/reducer/authSlice";
import {
    StatusBadge,
    type StatusStyle,
} from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import {
    ageOf,
    AUTHORS,
    fullName,
    PATIENT_STATUS,
} from "@/features/patients/patientLabels";
import type { Author, Patient, Person } from "@/features/patients/types";
import { UserGroupIcon } from "@/features/shell/icons";
import {
    DETAIL_HEADER,
    HeaderText,
} from "@/features/training/components/TrainingBits";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

export const PATIENTS_PATH = "/patients";
export const patientPath = (id: string) => `${PATIENTS_PATH}/${id}`;

/** "People & Care > Patients > <name> > <page>", as on every patient page. */
export function patientBreadcrumb(
    page: string,
    patient?: Patient,
): BreadcrumbItem[] {
    return [
        { label: "People & Care", href: PATIENTS_PATH, icon: UserGroupIcon },
        { label: "Patients", href: PATIENTS_PATH },
        ...(patient
            ? [{ label: fullName(patient), href: patientPath(patient.id) }]
            : []),
        { label: page },
    ];
}

/** A patient's name, status, code, age and email, as on every detail frame. */
export function PatientHeader({
    patient,
    breadcrumb,
    actions,
    titleRef,
}: {
    patient: Patient;
    breadcrumb: BreadcrumbItem[];
    actions?: React.ReactNode;
    titleRef?: React.Ref<HTMLHeadingElement>;
}) {
    return (
        <PageHeader
            className={cn(DETAIL_HEADER, "[&_h1+*]:ml-1")}
            breadcrumb={breadcrumb}
            title={fullName(patient)}
            titleRef={titleRef}
            titleAddon={
                <StatusBadge status={patient.status} styles={PATIENT_STATUS} />
            }
            description={
                <HeaderText>
                    {[
                        patient.code,
                        `${ageOf(patient.birthDate)} years`,
                        patient.email,
                    ].join(" · ")}
                </HeaderText>
            }
            actions={actions}
        />
    );
}

/** The signed in admin, as the stubbed actions record them. */
export function useActor(): Person {
    const user = useAppSelector(selectUser);
    return {
        name: user?.fullName ?? "Tenant admin",
        role: user?.role.name ?? "Tenant Admin",
        avatarUrl: null,
    };
}

/**
 * Wraps every action on a patient. Hidden without write access, and once the
 * patient is discharged, because the record is then read only.
 */
export function PatientAction({
    patient,
    children,
}: {
    patient: Patient;
    children: React.ReactNode;
}) {
    if (patient.status === "INACTIVE") return null;
    return <Can permission="PATIENT_CARE.write">{children}</Can>;
}

/** The Figma detail tabs: a 689px column and a 403px one. */
export function DetailColumns({
    main,
    side,
}: {
    main: React.ReactNode;
    side: React.ReactNode;
}) {
    return (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_25.1875rem]">
            <div className="flex min-w-0 flex-col gap-6">{main}</div>
            <div className="flex min-w-0 flex-col gap-6">{side}</div>
        </div>
    );
}

/** A 24px avatar beside a name, with the role when the frame shows it. */
export function PersonLine({
    person,
    withRole = false,
}: {
    person: Person;
    withRole?: boolean;
}) {
    return (
        <span className="flex items-center gap-2">
            <Avatar
                name={person.name}
                src={person.avatarUrl}
                size="xs"
                decorative
            />
            <span className="min-w-0 wrap-break-word">
                {withRole ? `${person.name} • ${person.role}` : person.name}
            </span>
        </span>
    );
}

/** A label over recorded text in the Figma's soft grey box. */
export function GreyBox({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="bg-muted flex flex-col gap-2 rounded-sm p-4">
            <span className="text-muted-foreground text-sm leading-[normal]">
                {label}
            </span>
            <p className="text-foreground text-base leading-[normal] whitespace-pre-line">
                {children}
            </p>
        </div>
    );
}

/** A value's badge without a border, at the 14px the health profile uses. */
export function ToneBadge({ style }: { style: StatusStyle }) {
    return (
        <Badge
            tone={style.tone}
            className="border-transparent px-2.5 text-sm font-semibold"
        >
            {style.label}
        </Badge>
    );
}

export function AuthorBadge({ author }: { author: Author }) {
    return (
        <Badge tone="neutral" className="h-5 border-transparent font-semibold">
            {AUTHORS[author]}
        </Badge>
    );
}

/** Who wrote a health record, and when. */
export function Provenance({ author, at }: { author: Author; at: string }) {
    return (
        <span className="flex items-center gap-4">
            <AuthorBadge author={author} />
            <span className="text-muted-foreground text-sm leading-[normal]">
                {formatDate(at)}
            </span>
        </span>
    );
}

/** The orange outlined button on the care plan and care request frames. */
export const OUTLINE = "border-primary text-primary font-semibold";

/** The 32px round pencil and bin buttons on a record; 28px and white on a grey row. */
export function RoundButton({
    label,
    danger,
    small,
    onClick,
    children,
}: {
    label: string;
    danger?: boolean;
    small?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
            className={cn(
                "hover:bg-pressed rounded-full",
                small ? "bg-card size-7" : "bg-muted size-8",
                danger && "text-danger",
            )}
        >
            {children}
        </Button>
    );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
    return (
        <p className="text-muted-foreground text-base leading-[normal]">
            {children}
        </p>
    );
}

/**
 * The item a dialog is about, kept while the dialog closes so its text does not
 * change during the closing animation.
 */
export function useDialogItem<Item>() {
    const [state, setState] = React.useState<{
        open: boolean;
        item: Item | null;
    }>({ open: false, item: null });
    return {
        ...state,
        show: (item: Item) => setState({ open: true, item }),
        setOpen: (open: boolean) => setState(current => ({ ...current, open })),
    };
}
