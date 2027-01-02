"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PlusIcon, UsersRoundIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { StateBadge } from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { styleOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { staffQueries } from "@/features/staff/api/staffQueries";
import { BandChip } from "@/features/staff/components/StaffBits";
import { STAFF_TYPE_STATUS } from "@/features/staff/components/staffStatus";
import { CreateStaffTypeDialog } from "@/features/staff/components/types/StaffTypeDialog";
import { STAFF_TYPE_PAGE_SIZE } from "@/features/staff/rules";
import type { StaffType, StaffTypeStatus } from "@/features/staff/types";
import { formatNumber } from "@/lib/format";

const TABS: readonly ClinicalTab<StaffTypeStatus>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "archived", label: "Archived", status: "ARCHIVED" },
];

/** One staff type, as a link to its page. */
function StaffTypeCard({ type }: { type: StaffType }) {
    return (
        <Link
            href={`/staff/types/${encodeURIComponent(type.id)}`}
            aria-label={`${type.name}, ${styleOf(STAFF_TYPE_STATUS, type.status).label}`}
            className="border-border bg-card hover:border-input-hover focus-ring flex w-full min-w-0 flex-col gap-5 rounded-xl border p-5 transition-colors"
        >
            <span className="flex flex-col gap-1">
                <span className="flex items-start justify-between gap-4">
                    <span className="text-foreground min-w-0 text-lg font-semibold wrap-anywhere">
                        {type.name}
                    </span>
                    <StateBadge
                        styles={STAFF_TYPE_STATUS}
                        value={type.status}
                    />
                </span>
                <span className="text-muted-foreground text-sm">
                    {type.description || "No description"}
                </span>
            </span>
            <span className="flex items-start justify-between gap-4">
                <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-muted-foreground text-xs">
                        Linked pay bands
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                        {type.payBands.length > 0 ? (
                            type.payBands.map(({ id, name }) => (
                                <BandChip key={id} name={name} />
                            ))
                        ) : (
                            <span className="text-foreground text-sm">
                                None
                            </span>
                        )}
                    </span>
                </span>
                <span className="flex shrink-0 flex-col gap-1.5">
                    <span className="text-muted-foreground text-xs">
                        Carers assigned
                    </span>
                    <span className="text-foreground text-sm font-medium tabular-nums">
                        {formatNumber(type.carersAssigned)}
                    </span>
                </span>
            </span>
            <span className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs">
                    Required competencies
                </span>
                <span className="text-foreground text-sm font-medium wrap-anywhere">
                    {type.competencies.join(" · ") || "None"}
                </span>
            </span>
        </Link>
    );
}

/** Staff Types (spec 0012): the figures, every type, and Add Staff Type. */
export function StaffTypesScreen() {
    const [createOpen, setCreateOpen] = React.useState(false);
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Staff Types"
                description="Define roles, pay bands and competencies for your care team."
                actions={
                    <Can permission="CARE_STAFF.configure">
                        <Button size="lg" onClick={() => setCreateOpen(true)}>
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Add Staff Type
                        </Button>
                        <CreateStaffTypeDialog
                            open={createOpen}
                            onOpenChange={setCreateOpen}
                        />
                    </Can>
                }
            />
            <ListBoundary label="staff types">
                <StaffTypes />
            </ListBoundary>
        </div>
    );
}

function StaffTypes() {
    const params = useTableParams({
        prefix: "types",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: {},
    });
    const search = useTableSearch(params);
    const summary = useQuery(staffQueries.typeSummary());
    const list = useQuery(
        staffQueries.types(
            listParams(TABS, params, search.search, STAFF_TYPE_PAGE_SIZE),
        ),
    );
    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="staff type figures"
                query={summary}
                figures={[
                    { label: "Total Staff Types", value: s => s.total },
                    { label: "Active Staff Types", value: s => s.active },
                    { label: "Carers Assigned", value: s => s.carersAssigned },
                ]}
            />
            <ClinicalList
                label="Staff types"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search staff types"
                tabs={TABS}
                pageSize={STAFF_TYPE_PAGE_SIZE}
                renderCard={type => <StaffTypeCard type={type} />}
                getRowId={type => type.id}
                empty={{
                    icon: UsersRoundIcon,
                    title: "No staff types yet",
                    text: "Create a staff type to link pay bands and required competencies to your care team.",
                }}
            />
        </>
    );
}
