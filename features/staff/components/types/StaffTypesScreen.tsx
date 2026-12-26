"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon, UsersRoundIcon } from "lucide-react";

import { AvatarStack } from "@/components/patterns/avatar-stack";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { wait } from "@/features/clinical/components/ClinicalBits";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { Can } from "@/features/permissions/components/Can";
import { BandChip } from "@/features/staff/components/StaffBits";
import { STAFF_TYPE_STATUS } from "@/features/staff/components/staffStatus";
import { StaffTypeDialog } from "@/features/staff/components/types/StaffTypeDialog";
import type { StaffTypeInput } from "@/features/staff/hooks/useStaffTypeController";
import { competencyName, findBand } from "@/features/staff/stubs/catalog";
import {
    STAFF_TYPES_STUB,
    type StaffType,
} from "@/features/staff/stubs/staffTypes";
import { notify } from "@/lib/notify";

const TABS: FinanceTab<StaffType>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", match: t => t.status === "ACTIVE" },
    {
        value: "archived",
        label: "Archived",
        match: t => t.status === "ARCHIVED",
    },
];

/** STUB: the record the create staff type endpoint will return. */
export function newStaffType(input: StaffTypeInput): StaffType {
    const today = new Date().toISOString().slice(0, 10);
    const rate = Math.max(
        ...input.payBandIds.map(id => findBand(id)?.hourlyRate ?? 0),
    );
    return {
        id: `type-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
        ...input,
        status: "ACTIVE",
        carersAssigned: 0,
        sample: [],
        effectiveFrom: today,
        createdBy: "You", // STUB: the signed in admin's name
        rateHistory: [
            { hourlyRate: rate, effectiveFrom: today, status: "ACTIVE" },
        ],
    };
}

/** One staff type card, a link to its detail page. */
function StaffTypeCard({ type }: { type: StaffType }) {
    return (
        <Link
            href={`/staff/types/${type.id}`}
            aria-label={`${type.name}, ${STAFF_TYPE_STATUS[type.status].label}`}
            className="border-border bg-card hover:border-input-hover focus-ring flex w-full flex-col gap-5 rounded-xl border p-5 transition-colors"
        >
            <span className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-4">
                    <span className="text-foreground text-lg font-semibold">
                        {type.name}
                    </span>
                    <StatusBadge
                        status={type.status}
                        styles={STAFF_TYPE_STATUS}
                    />
                </span>
                <span className="text-muted-foreground text-sm">
                    {type.description}
                </span>
            </span>
            <span className="flex items-start justify-between gap-4">
                <span className="flex flex-col gap-1.5">
                    <span className="text-muted-foreground text-xs">
                        Linked pay bands
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                        {type.payBandIds.map(id => (
                            <BandChip key={id} bandId={id} />
                        ))}
                    </span>
                </span>
                <span className="flex flex-col gap-1.5">
                    <span className="text-muted-foreground text-xs">
                        Carers assigned
                    </span>
                    {type.carersAssigned > 0 ? (
                        <AvatarStack
                            people={type.sample}
                            total={type.carersAssigned}
                        />
                    ) : (
                        <span className="text-foreground text-sm">
                            None yet
                        </span>
                    )}
                </span>
            </span>
            <span className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs">
                    Required competencies
                </span>
                <span className="text-foreground text-sm font-medium">
                    {type.competencyIds.map(competencyName).join(" · ")}
                </span>
            </span>
        </Link>
    );
}

/**
 * Staff Types (spec 0012): totals, the staff type cards with their status
 * tabs, and Add Staff Type. UI only: a new type is kept on this page.
 */
export function StaffTypesScreen() {
    // STUB: becomes the staff types query; new types are kept locally.
    const [types, setTypes] = React.useState(STAFF_TYPES_STUB);
    const [createOpen, setCreateOpen] = React.useState(false);

    const active = types.filter(type => type.status === "ACTIVE");
    const assigned = types.reduce((sum, type) => sum + type.carersAssigned, 0);

    const addButton = (variant: "primary" | "secondary") => (
        <Can permission="CARE_STAFF.configure">
            <Button
                size={variant === "primary" ? "lg" : "md"}
                variant={variant}
                onClick={() => setCreateOpen(true)}
            >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Add Staff Type
            </Button>
        </Can>
    );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Staff Types"
                description="Define roles, pay bands and competencies for your care team."
                actions={addButton("primary")}
            />

            <MetricGroup>
                <MetricCard label="Total Staff Types" value={types.length} />
                <MetricCard label="Active Staff Types" value={active.length} />
                <MetricCard label="Carers Assigned" value={assigned} />
            </MetricGroup>

            <FinanceTable
                label="Staff types"
                prefix="types"
                tabs={TABS}
                rows={types}
                renderCard={type => <StaffTypeCard type={type} />}
                getRowId={type => type.id}
                getRowHref={type => `/staff/types/${type.id}`}
                getDate={type => type.effectiveFrom}
                dateLabel="Effective date"
                pageSize={9}
                empty={{
                    icon: UsersRoundIcon,
                    title: "No staff type yet",
                    text: "Create a staff type to link pay bands and required competencies to your care team.",
                    action: addButton("secondary"),
                }}
            />

            <StaffTypeDialog
                mode="create"
                open={createOpen}
                onOpenChange={setCreateOpen}
                takenNames={types.map(type => type.name.toLowerCase())}
                onSave={async input => {
                    await wait(600); // STUB: becomes the create staff type mutation
                    setTypes(current => [newStaffType(input), ...current]);
                    notify.success(
                        "Staff type created",
                        `${input.name} can now be assigned to staff.`,
                    );
                }}
            />
        </div>
    );
}
