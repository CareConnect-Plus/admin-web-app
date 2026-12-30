"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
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
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import {
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import {
    PATIENTS_PATH,
    patientPath,
} from "@/features/patients/components/PatientBits";
import {
    ageOf,
    formatPhone,
    fullName,
    PATIENT_STATUS,
    styleOptions,
} from "@/features/patients/patientLabels";
import { usePatientsStub } from "@/features/patients/stubs/patients";
import type { Patient, PatientStatus } from "@/features/patients/types";
import {
    HeaderText,
    LIST_HEADER,
} from "@/features/training/components/TrainingBits";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Care Active", status: "CARE_ACTIVE" },
    { value: "inactive", label: "Inactive Care", status: "INACTIVE" },
] as const;

const STATUS_KEYS = Object.keys(PATIENT_STATUS) as PatientStatus[];
const FILTERS = { status: tableFilter.manyOf(STATUS_KEYS) };
const STATUS_OPTIONS = styleOptions(PATIENT_STATUS);

const PAGE_SIZE = 5; // as the Figma table

const COLUMNS: DataTableColumn<Patient>[] = [
    {
        id: "name",
        header: "Name",
        cell: patient => (
            <span className="flex flex-col">
                <span className="text-foreground text-base leading-[normal]">
                    {fullName(patient)}
                </span>
                <span className="text-muted-foreground leading-[normal] font-normal">
                    {patient.code}
                </span>
            </span>
        ),
        rowLink: true,
        className: "w-full",
    },
    {
        id: "age",
        header: "Age",
        cell: patient => (
            <span className="text-base tabular-nums">
                {ageOf(patient.birthDate)}
            </span>
        ),
    },
    {
        id: "phone",
        header: "Phone Number",
        cell: patient => (
            <span className="text-base whitespace-nowrap tabular-nums">
                {formatPhone(patient.phone)}
            </span>
        ),
    },
    {
        id: "supervisor",
        header: "Supervisor",
        cell: ({ supervisor }) => (
            <span className="text-base">
                <PersonCell
                    name={supervisor.name}
                    avatarUrl={supervisor.avatarUrl}
                />
            </span>
        ),
    },
    {
        id: "registered",
        header: "Registered",
        cell: patient => (
            <span className="text-base whitespace-nowrap">
                {formatDate(patient.registeredAt)}
            </span>
        ),
    },
    {
        id: "status",
        header: "Status",
        cell: patient => (
            <StatusBadge status={patient.status} styles={PATIENT_STATUS} />
        ),
    },
];

function AddPatientLink({ variant }: { variant: "primary" | "secondary" }) {
    const primary = variant === "primary";
    return (
        <Can permission="PATIENT_CARE.write">
            <Link
                href={`${PATIENTS_PATH}/new`}
                className={cn(
                    buttonVariants({ variant, size: primary ? "lg" : "sm" }),
                    "font-semibold",
                    primary && "text-base",
                )}
            >
                <PlusIcon
                    aria-hidden="true"
                    className={primary ? "size-6" : "size-5"}
                />
                Add Patient
            </Link>
        </Can>
    );
}

/**
 * Patient Management (spec 0031, Figma nodes 4458:48014 and 4458:48125): three
 * figures and the patients. UI only.
 */
export function PatientsScreen() {
    const patients = usePatientsStub(); // STUB: becomes the patient list query
    const count = (status: PatientStatus) =>
        patients.filter(patient => patient.status === status).length;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={LIST_HEADER}
                title="Patient Management"
                description={
                    <HeaderText className="max-w-171">
                        Manage patient records, registration, assessments, and
                        care status across your organisation.
                    </HeaderText>
                }
                actions={<AddPatientLink variant="primary" />}
            />
            <div className="flex flex-col gap-6">
                <MetricGroup>
                    {(
                        [
                            ["Total patients", patients.length],
                            [
                                "Awaiting assessment",
                                count("AWAITING_ASSESSMENT"),
                            ],
                            ["Active care", count("CARE_ACTIVE")],
                        ] as const
                    ).map(([label, value]) => (
                        <MetricCard
                            key={label}
                            label={label}
                            value={value}
                            labelClassName="text-base leading-[normal]"
                        />
                    ))}
                </MetricGroup>
                <div className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4">
                    <React.Suspense fallback={<TableFallback />}>
                        <PatientsTable patients={patients} />
                    </React.Suspense>
                </div>
            </div>
        </div>
    );
}

/** STUB: rows are filtered and paged here until the endpoint does it. */
function PatientsTable({ patients }: { patients: readonly Patient[] }) {
    const params = useTableParams({
        prefix: "patients",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const tab = TABS.find(t => t.value === params.tab);
    const { status } = params.filters;
    const visible = patients.filter(
        patient =>
            (!tab || !("status" in tab) || patient.status === tab.status) &&
            (status.length === 0 || status.includes(patient.status)),
    );

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <SegmentTabs
            label="Care status"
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
                    title="Filter patients"
                >
                    {formik => (
                        <CheckboxGroupField
                            label="Status"
                            options={STATUS_OPTIONS}
                            field={formik.getFieldProps("status")}
                            meta={formik.getFieldMeta("status")}
                            helpers={formik.getFieldHelpers("status")}
                        />
                    )}
                </FiltersPopover>
            }
        >
            <DataTable
                embedded
                className="-mx-6"
                label="Patients"
                columns={COLUMNS}
                data={visible.slice(start, start + PAGE_SIZE)}
                getRowId={patient => patient.id}
                getRowHref={patient => patientPath(patient.id)}
                getRowLabel={fullName}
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
                    icon: UserGroupSolidIcon,
                    title: "No patients yet",
                    text: "No patients have been added yet. Register a patient to start managing their care records and clinical information.",
                    action: <AddPatientLink variant="secondary" />,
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
                Loading patients
            </span>
            <Skeleton className="h-9 w-80" />
            <Skeleton className="h-80 w-full" />
        </div>
    );
}
