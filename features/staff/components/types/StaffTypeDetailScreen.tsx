"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArchiveIcon, PencilIcon, UsersRoundIcon } from "lucide-react";

import {
    DataTable,
    toTableStatus,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    HistoryCard,
    NOT_RECORDED,
    StateBadge,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { PersonCell } from "@/features/finance/components/FinanceBits";
import { SimpleTable, money } from "@/features/finance/components/FinanceKit";
import { mustBeSaved } from "@/features/finance/lib/act";
import { Can } from "@/features/permissions/components/Can";
import { staffApi } from "@/features/staff/api/staffApi";
import {
    askAgain,
    showType,
    staffMutations,
    staffQueries,
} from "@/features/staff/api/staffQueries";
import {
    StaffPart,
    dayOr,
    staffBreadcrumb,
} from "@/features/staff/components/StaffBits";
import {
    STAFF_STATUS,
    STAFF_TYPE_STATUS,
} from "@/features/staff/components/staffStatus";
import { EditStaffTypeDialog } from "@/features/staff/components/types/StaffTypeDialog";
import { actOn } from "@/features/staff/lib/act";
import { roleLabel, staffName } from "@/features/staff/lib/staffRecords";
import { STAFF_PAGE_SIZE } from "@/features/staff/rules";
import type { StaffRow, StaffType } from "@/features/staff/types";
import { formatNumber } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = staffBreadcrumb(
    { label: "Staff types", href: "/staff/types" },
    "Staff type detail",
);

const COLUMNS: DataTableColumn<StaffRow>[] = [
    {
        id: "name",
        header: "Staff Name",
        cell: person => (
            <PersonCell name={staffName(person)} avatarUrl={person.avatarUrl} />
        ),
        rowLink: true,
    },
    {
        id: "role",
        header: "Staff Role",
        cell: person => roleLabel(person.role),
        className: "whitespace-nowrap",
    },
    {
        id: "band",
        header: "Pay Band",
        cell: person => person.payBandName || NOT_RECORDED,
    },
    {
        id: "status",
        header: "Status",
        cell: person => (
            <StateBadge styles={STAFF_STATUS} value={person.status} />
        ),
    },
];

/**
 * One staff type (spec 0012 AC-23): its pay bands and competencies, who holds
 * it, and its activity log.
 */
export function StaffTypeDetailScreen({ typeId }: { typeId: string }) {
    const query = useQuery(staffQueries.type(typeId));
    return (
        <RecordPage query={query} label="this staff type">
            {type => <StaffTypeDetail type={type} />}
        </RecordPage>
    );
}

function StaffTypeDetail({ type }: { type: StaffType }) {
    const activity = useQuery(staffQueries.typeActivity(type.id));
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={type.name}
                titleAddon={
                    <StateBadge
                        styles={STAFF_TYPE_STATUS}
                        value={type.status}
                    />
                }
                description={type.description || "No description"}
                breadcrumb={BREADCRUMB}
                actions={
                    <Can permission="CARE_STAFF.configure">
                        <TypeActions type={type} />
                    </Can>
                }
            />
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex min-w-0 flex-col gap-6">
                    <SectionCard title="Overview">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Carers assigned",
                                    value: formatNumber(type.carersAssigned),
                                },
                                {
                                    label: "Created by",
                                    value: type.createdByName || NOT_RECORDED,
                                },
                                {
                                    label: "Created on",
                                    value: dayOr(type.createdAt),
                                },
                                {
                                    label: "Last updated",
                                    value: dayOr(type.updatedAt),
                                },
                                {
                                    label: "Required competencies",
                                    value:
                                        type.competencies.join(" · ") || "None",
                                },
                            ]}
                        />
                    </SectionCard>
                    <SectionCard title="Linked pay bands">
                        {type.payBands.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No pay band is linked yet.
                            </p>
                        ) : (
                            <SimpleTable
                                label="Linked pay bands"
                                headers={["Pay Band", "Hourly Rate"]}
                                rows={type.payBands.map(
                                    ({ id, name, hourlyRate }) => ({
                                        id,
                                        cells: [name, money(hourlyRate)],
                                    }),
                                )}
                            />
                        )}
                    </SectionCard>
                    <React.Suspense
                        fallback={<Skeleton className="h-80 rounded-xl" />}
                    >
                        <StaffWithType typeId={type.id} />
                    </React.Suspense>
                </div>
                <StaffPart query={activity} label="the activity log">
                    {history => (
                        <HistoryCard title="Activity log" history={history} />
                    )}
                </StaffPart>
            </div>
        </div>
    );
}

/** Everyone who holds the type, whatever their role and status. */
function StaffWithType({ typeId }: { typeId: string }) {
    const params = useTableParams({ prefix: "holders", sortableFields: [] });
    const query = useQuery(
        staffQueries.list({
            staffTypeId: typeId,
            page: params.page - 1,
            size: STAFF_PAGE_SIZE,
        }),
    );
    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    return (
        <StaffPart query={query} label="the staff with this type">
            {({ items, totalItems }) => (
                <SectionCard
                    title="Staff with this type"
                    description={`${plural(totalItems, "person", "people")}, supervisors included`}
                >
                    <DataTable
                        embedded
                        className="-mx-6"
                        label="Staff with this type"
                        columns={COLUMNS}
                        data={items}
                        getRowId={person => person.id}
                        getRowHref={person =>
                            `/staff/${encodeURIComponent(person.id)}`
                        }
                        page={params.page}
                        totalPages={totalPages ?? 0}
                        onPageChange={params.setPage}
                        pageSize={STAFF_PAGE_SIZE}
                        sort={null}
                        onSortChange={() => {}}
                        status={toTableStatus({
                            ...query,
                            // StaffPart already says a refresh failed.
                            isError: false,
                            isFetching:
                                query.isFetching && query.isPlaceholderData,
                        })}
                        onRetry={() => void query.refetch()}
                        empty={{
                            icon: UsersRoundIcon,
                            title: "Nobody has this type yet",
                            text: "Staff appear here once this type is chosen for them.",
                        }}
                        hasActiveFilters={false}
                        onClearFilters={() => {}}
                        viewKey={typeId}
                    />
                </SectionCard>
            )}
        </StaffPart>
    );
}

/** An archived type shows neither button. An open form stays until it closes. */
function TypeActions({ type }: { type: StaffType }) {
    const { id, name } = type;
    const queryClient = useQueryClient();
    const archiving = useMutation(staffMutations.archiveType(queryClient, id));
    const [editOpen, setEditOpen] = React.useState(false);
    const [archiveOpen, setArchiveOpen] = React.useState(false);

    const archive = async () => {
        mustBeSaved(
            await actOn({
                read: () => staffApi.type(id),
                history: () => staffApi.typeActivity(id),
                // The button shows only while the type is not archived.
                same: now => now.status !== "ARCHIVED",
                show: now => showType(queryClient, id, now),
                send: () => archiving.mutateAsync(),
                recheck: () => askAgain(queryClient),
                onTaken: () => setArchiveOpen(false),
            }),
        );
        notify.success(
            "Staff type archived",
            `${name} can no longer be chosen for staff.`,
        );
    };

    return (
        <>
            {type.status !== "ARCHIVED" && (
                <>
                    <Button
                        variant="secondary"
                        size="lg"
                        onClick={() => setArchiveOpen(true)}
                    >
                        <ArchiveIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Archive
                    </Button>
                    <Button size="lg" onClick={() => setEditOpen(true)}>
                        <PencilIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Edit
                    </Button>
                </>
            )}
            <ConfirmDialog
                open={archiveOpen}
                onOpenChange={setArchiveOpen}
                tone="warning"
                title={`Archive ${name}?`}
                description={<ArchiveText typeId={id} />}
                confirmLabel="Archive Staff Type"
                onConfirm={archive}
            />
            <EditStaffTypeDialog
                open={editOpen}
                onOpenChange={setEditOpen}
                type={type}
            />
        </>
    );
}

/** Mounted with the dialog, so the number is read as it opens. */
function ArchiveText({ typeId }: { typeId: string }) {
    const query = useQuery(
        staffQueries.list({
            staffTypeId: typeId,
            page: 0,
            size: STAFF_PAGE_SIZE,
        }),
    );
    const total =
        query.isSuccess && query.isFetchedAfterMount
            ? query.data.totalItems
            : null;
    return (
        <>
            {total === null
                ? "Staff who have this type keep it."
                : total === 0
                  ? "Nobody has this type."
                  : `${plural(total, "person has this type and keeps", "people have this type and keep")} it.`}{" "}
            It can no longer be chosen for staff, and this cannot be undone
            here.
        </>
    );
}
