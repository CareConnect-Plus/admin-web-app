"use client";

import * as React from "react";
import { PlusIcon, UsersRoundIcon } from "lucide-react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { DateRangeField } from "@/components/form/date-range-field";
import {
    DataTable,
    FiltersPopover,
    SegmentTabs,
    tableFilter,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { AddStaffDialog } from "@/features/staff/components/list/AddStaffDialog";
import {
    STAFF_STATUS,
    STAFF_STATUS_KEYS,
} from "@/features/staff/components/staffStatus";
import {
    STAFF_PAY_BANDS,
    STAFF_ROLES,
    findBand,
} from "@/features/staff/stubs/catalog";
import { STAFF_STUB, type StaffMember } from "@/features/staff/stubs/staff";
import {
    STAFF_TYPES_STUB,
    findStaffType,
} from "@/features/staff/stubs/staffTypes";
import { formatDate, toIsoDate } from "@/lib/format";

const TABS = [
    { value: "all", label: "All" },
    { value: "carer", label: "Carer", role: "CARER" },
    { value: "supervisor", label: "Supervisor", role: "SUPERVISOR" },
] as const;

const BAND_IDS = STAFF_PAY_BANDS.map(band => band.id);
const TYPE_IDS = STAFF_TYPES_STUB.map(type => type.id);

const FILTERS = {
    status: tableFilter.manyOf(STAFF_STATUS_KEYS),
    range: tableFilter.isoDateRange(),
    band: tableFilter.manyOf(BAND_IDS),
    type: tableFilter.manyOf(TYPE_IDS),
};

const STATUS_OPTIONS = STAFF_STATUS_KEYS.map(key => ({
    value: key,
    label: STAFF_STATUS[key].label,
}));
const BAND_OPTIONS = STAFF_PAY_BANDS.map(band => ({
    value: band.id,
    label: band.name,
}));
const TYPE_OPTIONS = STAFF_TYPES_STUB.filter(t => t.status === "ACTIVE").map(
    type => ({ value: type.id, label: type.name }),
);

const PAGE_SIZE = 10;

const COLUMNS: DataTableColumn<StaffMember>[] = [
    {
        id: "name",
        header: "Staff Name",
        cell: person => (
            <span className="flex items-center gap-3">
                <Avatar
                    name={person.fullName}
                    src={person.avatarUrl}
                    size="md"
                    decorative
                />
                <span className="flex min-w-0 flex-col">
                    <span className="text-foreground text-base whitespace-nowrap">
                        {person.fullName}
                    </span>
                    <span className="text-muted-foreground font-normal whitespace-nowrap">
                        {person.email}
                    </span>
                </span>
            </span>
        ),
        rowLink: true,
        className: "min-w-64",
    },
    {
        id: "role",
        header: "Staff Role",
        cell: person => STAFF_ROLES[person.role],
    },
    {
        id: "type",
        header: "Staff Type",
        cell: person => findStaffType(person.staffTypeId)?.name ?? "–",
    },
    {
        id: "band",
        header: "Pay Band",
        cell: person => findBand(person.payBandId)?.name ?? "–",
    },
    {
        id: "added",
        header: "Date Added",
        cell: person => formatDate(person.addedAt),
    },
    {
        id: "status",
        header: "Status",
        cell: person => (
            <StatusBadge status={person.status} styles={STAFF_STATUS} />
        ),
    },
];

/**
 * Staff Management (spec 0012): totals, the staff table with its role tabs
 * and filters, and Add Staff. UI only: a new staff member is kept on this
 * page until the endpoint exists.
 */
export function StaffScreen() {
    // STUB: becomes the staff query; new staff are kept locally.
    const [staff, setStaff] = React.useState(STAFF_STUB);
    const [addOpen, setAddOpen] = React.useState(false);

    const count = (status: StaffMember["status"]) =>
        staff.filter(person => person.status === status).length;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Staff Management"
                description="Manage your organization’s staff, oversee onboarding, and keep employee records up to date."
                actions={
                    <Can permission="CARE_STAFF.write">
                        <Button size="lg" onClick={() => setAddOpen(true)}>
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Add Staff
                        </Button>
                    </Can>
                }
            />

            <MetricGroup>
                <MetricCard label="Total staff" value={staff.length} />
                <MetricCard label="Active" value={count("ACTIVE")} />
                <MetricCard
                    label="Pending Verification"
                    value={count("PENDING_VERIFICATION")}
                />
            </MetricGroup>

            <section
                aria-label="Staff"
                className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4 shadow-sm"
            >
                <React.Suspense fallback={<TableFallback />}>
                    <StaffTable rows={staff} onAdd={() => setAddOpen(true)} />
                </React.Suspense>
            </section>

            <AddStaffDialog
                open={addOpen}
                onOpenChange={setAddOpen}
                onAdded={person => setStaff(current => [person, ...current])}
            />
        </div>
    );
}

/**
 * STUB: rows are filtered and paged here until the staff endpoint exists;
 * then the query takes the tab, filters and page instead.
 */
function StaffTable({
    rows,
    onAdd,
}: {
    rows: readonly StaffMember[];
    onAdd: () => void;
}) {
    const params = useTableParams({
        prefix: "staff",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const tab = TABS.find(t => t.value === params.tab);
    const { status, range, band, type } = params.filters;
    const visible = rows.filter(person => {
        if (tab && "role" in tab && person.role !== tab.role) return false;
        if (status.length > 0 && !status.includes(person.status)) return false;
        if (band.length > 0 && !band.includes(person.payBandId ?? ""))
            return false;
        if (type.length > 0 && !type.includes(person.staffTypeId ?? ""))
            return false;
        if (range) {
            const day = toIsoDate(person.addedAt);
            if (day < range.from || day > range.to) return false;
        }
        return true;
    });

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <SegmentTabs
            label="Staff role"
            tabs={TABS}
            value={params.tab}
            onValueChange={params.setTab}
            className="px-6"
            actions={
                <FiltersPopover
                    values={params.filters}
                    defaults={params.defaultFilters}
                    activeCount={params.activeFilterCount}
                    onApply={params.setFilters}
                    title="Filters"
                >
                    {formik => (
                        <div className="flex flex-col gap-5">
                            <CheckboxGroupField
                                label="Status"
                                columns={2}
                                options={STATUS_OPTIONS}
                                field={formik.getFieldProps("status")}
                                meta={formik.getFieldMeta("status")}
                                helpers={formik.getFieldHelpers("status")}
                            />
                            <DateRangeField
                                label="Date added range"
                                field={formik.getFieldProps("range")}
                                meta={formik.getFieldMeta("range")}
                                helpers={formik.getFieldHelpers("range")}
                            />
                            <CheckboxGroupField
                                label="Pay band"
                                columns={2}
                                options={BAND_OPTIONS}
                                field={formik.getFieldProps("band")}
                                meta={formik.getFieldMeta("band")}
                                helpers={formik.getFieldHelpers("band")}
                            />
                            <CheckboxGroupField
                                label="Staff type"
                                columns={2}
                                options={TYPE_OPTIONS}
                                field={formik.getFieldProps("type")}
                                meta={formik.getFieldMeta("type")}
                                helpers={formik.getFieldHelpers("type")}
                            />
                        </div>
                    )}
                </FiltersPopover>
            }
        >
            <DataTable
                embedded
                className="-mx-6"
                label="Staff"
                columns={COLUMNS}
                data={visible.slice(start, start + PAGE_SIZE)}
                getRowId={person => person.id}
                getRowHref={person => `/staff/${person.id}`}
                getRowLabel={person => person.fullName}
                page={params.page}
                totalPages={totalPages}
                onPageChange={params.setPage}
                pageSize={PAGE_SIZE}
                alwaysShowPagination
                sort={null}
                onSortChange={() => {}}
                status="success" // STUB: becomes toTableStatus(query)
                onRetry={() => {}} // STUB: becomes the query's refetch
                empty={{
                    icon: UsersRoundIcon,
                    title: "No staff added yet",
                    text: "Add staff members to manage their profiles, onboarding and payouts.",
                    action: (
                        <Can permission="CARE_STAFF.write">
                            <Button variant="secondary" onClick={onAdd}>
                                <PlusIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Add Staff
                            </Button>
                        </Can>
                    ),
                }}
                hasActiveFilters={params.hasActiveFilters}
                onClearFilters={params.clearAll}
                viewKey={params.viewKey}
            />
        </SegmentTabs>
    );
}

function TableFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-5 px-6">
            <span role="status" className="sr-only">
                Loading staff
            </span>
            <Skeleton className="h-9 w-80" />
            <Skeleton className="h-80 w-full" />
        </div>
    );
}
