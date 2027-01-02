"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { PlusIcon, UsersRoundIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import { SelectField } from "@/components/form/select-field";
import {
    FiltersPopover,
    tableFilter,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    NOT_RECORDED,
    StateBadge,
    TextLink,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { PersonCell } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import type { PickerOption } from "@/features/pickers/types";
import { staffQueries } from "@/features/staff/api/staffQueries";
import { dayOr } from "@/features/staff/components/StaffBits";
import { AddStaffDialog } from "@/features/staff/components/StaffFormDialog";
import { STAFF_STATUS } from "@/features/staff/components/staffStatus";
import { roleLabel, staffName } from "@/features/staff/lib/staffRecords";
import { STAFF_PAGE_SIZE } from "@/features/staff/rules";
import {
    STAFF_STATUSES,
    type StaffRole,
    type StaffRow,
} from "@/features/staff/types";

const TABS: { value: string; label: string; role?: StaffRole }[] = [
    { value: "all", label: "All" },
    { value: "carer", label: "Carer", role: "CARER" },
    { value: "supervisor", label: "Supervisor", role: "SUPERVISOR" },
];
const FILTERS = {
    status: tableFilter.oneOf(STAFF_STATUSES),
    type: tableFilter.id(),
    band: tableFilter.id(),
    range: tableFilter.isoDateRange(),
};
const STATUS_OPTIONS = STAFF_STATUSES.map(status => ({
    value: status as string,
    label: STAFF_STATUS[status].label,
}));

const COLUMNS: DataTableColumn<StaffRow>[] = [
    {
        id: "name",
        header: "Staff Name",
        cell: person => (
            <PersonCell
                name={staffName(person)}
                detail={
                    person.fullName ? (person.email ?? undefined) : undefined
                }
                avatarUrl={person.avatarUrl}
            />
        ),
        rowLink: true,
        className: "min-w-64",
    },
    {
        id: "role",
        header: "Staff Role",
        cell: person => roleLabel(person.role),
        className: "whitespace-nowrap",
    },
    {
        id: "type",
        header: "Staff Type",
        cell: person => person.staffTypeName || NOT_RECORDED,
    },
    {
        id: "band",
        header: "Pay Band",
        cell: person => person.payBandName || NOT_RECORDED,
    },
    {
        id: "added",
        header: "Date Added",
        cell: person => dayOr(person.addedAt),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: person => (
            <StateBadge styles={STAFF_STATUS} value={person.status} />
        ),
    },
];

type NotEmailed = { name: string; id: string | null };

/** Staff Management (spec 0012): the figures, everyone, and Add Staff. */
export function StaffScreen() {
    const [addOpen, setAddOpen] = React.useState(false);
    const [notEmailed, setNotEmailed] = React.useState<NotEmailed | null>(null);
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
                        <AddStaffDialog
                            open={addOpen}
                            onOpenChange={setAddOpen}
                            onNotEmailed={(name, { id }) =>
                                setNotEmailed({ name, id })
                            }
                        />
                    </Can>
                }
            />
            {notEmailed && (
                <Alert
                    tone="warning"
                    title={`${notEmailed.name} was added, but no invitation email went out`}
                    action={
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setNotEmailed(null)}
                        >
                            Dismiss
                        </Button>
                    }
                >
                    {notEmailed.id ? (
                        <>
                            <TextLink
                                href={`/staff/${encodeURIComponent(notEmailed.id)}`}
                            >
                                Open their profile
                            </TextLink>{" "}
                            and choose Resend invitation.
                        </>
                    ) : (
                        "Find them in the list, open their profile and choose Resend invitation."
                    )}
                </Alert>
            )}
            <ListBoundary label="staff">
                <StaffList />
            </ListBoundary>
        </div>
    );
}

/** The choices, and the one in the URL when it is no longer active. */
const choices = (
    listed: readonly PickerOption[] = [],
    chosen: string | null,
) => [
    ...listed.map(({ id, name }) => ({ value: id, label: name })),
    ...(chosen && !listed.some(({ id }) => id === chosen)
        ? [{ value: chosen, label: "No longer active" }]
        : []),
];

/** The API searches, filters and pages. All but the search live in the URL. */
function StaffList() {
    const params = useTableParams({
        prefix: "staff",
        tabs: TABS.map(({ value }) => value),
        sortableFields: [],
        filters: FILTERS,
    });
    const search = useTableSearch(params);
    const role = TABS.find(({ value }) => value === params.tab)?.role;
    const { status, type, band, range } = params.filters;

    const summary = useQuery(staffQueries.summary());
    const list = useQuery(
        staffQueries.list({
            ...(role ? { role } : {}),
            ...(status ? { status } : {}),
            ...(search.search ? { search: search.search } : {}),
            ...(type ? { staffTypeId: type } : {}),
            ...(band ? { payBandId: band } : {}),
            ...(range ? { from: range.from, to: range.to } : {}),
            page: params.page - 1,
            size: STAFF_PAGE_SIZE,
        }),
    );
    const types = useQuery(pickersQueries.options("staff-types"));
    const bands = useQuery(pickersQueries.options("pay-bands"));

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="staff figures"
                query={summary}
                figures={[
                    { label: "Total staff", value: s => s.total },
                    { label: "Active", value: s => s.active },
                    {
                        label: "Pending Verification",
                        value: s => s.pendingVerification,
                    },
                ]}
            />
            <ClinicalList
                label="Staff"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search by name or email"
                tabs={TABS}
                tabsLabel="Staff role"
                pageSize={STAFF_PAGE_SIZE}
                columns={COLUMNS}
                getRowId={person => person.id}
                getRowHref={person => `/staff/${encodeURIComponent(person.id)}`}
                filters={
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter staff"
                    >
                        {formik => (
                            <>
                                <SelectField
                                    label="Status"
                                    placeholder="Any status"
                                    options={STATUS_OPTIONS}
                                    field={formik.getFieldProps("status")}
                                    meta={formik.getFieldMeta("status")}
                                    helpers={formik.getFieldHelpers("status")}
                                />
                                <SelectField
                                    label="Staff type"
                                    placeholder="Any staff type"
                                    hint={
                                        types.isError
                                            ? "We could not load the staff types."
                                            : undefined
                                    }
                                    options={choices(types.data, type)}
                                    field={formik.getFieldProps("type")}
                                    meta={formik.getFieldMeta("type")}
                                    helpers={formik.getFieldHelpers("type")}
                                />
                                <SelectField
                                    label="Pay band"
                                    placeholder="Any pay band"
                                    hint={
                                        bands.isError
                                            ? "We could not load the pay bands."
                                            : undefined
                                    }
                                    options={choices(bands.data, band)}
                                    field={formik.getFieldProps("band")}
                                    meta={formik.getFieldMeta("band")}
                                    helpers={formik.getFieldHelpers("band")}
                                />
                                <DateRangeField
                                    label="Date added"
                                    field={formik.getFieldProps("range")}
                                    meta={formik.getFieldMeta("range")}
                                    helpers={formik.getFieldHelpers("range")}
                                />
                            </>
                        )}
                    </FiltersPopover>
                }
                empty={{
                    icon: UsersRoundIcon,
                    title: "No staff added yet",
                    text: "Add staff members to manage their profiles, onboarding and payouts.",
                }}
            />
        </>
    );
}
