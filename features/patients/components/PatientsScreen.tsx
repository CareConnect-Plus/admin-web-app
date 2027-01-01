"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PlusIcon, SearchIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    SegmentTabs,
    tableFilter,
    toTableStatus,
    useTableParams,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { NotYet, PersonCell } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { patientsQueries } from "@/features/patients/api/patientsQueries";
import {
    DotBadge,
    nameOf,
    PATIENTS_PATH,
    patientPath,
} from "@/features/patients/components/PatientBits";
import {
    formatPhone,
    PATIENT_STATUS,
    styleOf,
    styleOptions,
} from "@/features/patients/patientLabels";
import {
    PATIENT_STATUSES,
    type PatientRow,
    type PatientSummary,
} from "@/features/patients/types";
import {
    HeaderText,
    LIST_HEADER,
} from "@/features/training/components/TrainingBits";
import { useDebounce } from "@/hooks/useDebounce";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Care Active", status: "CARE_ACTIVE" },
    { value: "inactive", label: "Inactive Care", status: "INACTIVE_CARE" },
] as const;

/** One status, because the API takes one. */
const FILTERS = { status: tableFilter.oneOf(PATIENT_STATUSES) };
const STATUS_OPTIONS = styleOptions(PATIENT_STATUS);

const PAGE_SIZE = 5; // as the Figma table
const SEARCH_DELAY_MS = 300;
const SEARCH_MAX = 100; // ASSUMED:

const COLUMNS: DataTableColumn<PatientRow>[] = [
    {
        id: "name",
        header: "Name",
        cell: patient => (
            <span className="flex flex-col">
                <span className="text-foreground text-base leading-[normal]">
                    {nameOf(patient)}
                </span>
                <span className="text-muted-foreground leading-[normal] font-normal">
                    {patient.patientCode}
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
                {patient.age ?? <NotYet label="Age not recorded" />}
            </span>
        ),
    },
    {
        id: "phone",
        header: "Phone Number",
        cell: patient => (
            <span className="text-base whitespace-nowrap tabular-nums">
                {patient.phone ? (
                    formatPhone(patient.phone)
                ) : (
                    <NotYet label="No phone number" />
                )}
            </span>
        ),
    },
    {
        id: "supervisor",
        header: "Supervisor",
        cell: ({ supervisorName }) => (
            <span className="text-base">
                {supervisorName ? (
                    <PersonCell name={supervisorName} />
                ) : (
                    <NotYet label="No supervisor assigned" />
                )}
            </span>
        ),
    },
    {
        id: "registered",
        header: "Registered",
        cell: patient => (
            <span className="text-base whitespace-nowrap">
                {patient.registeredAt ? (
                    formatDate(patient.registeredAt)
                ) : (
                    <NotYet label="Not recorded" />
                )}
            </span>
        ),
    },
    {
        id: "status",
        header: "Status",
        cell: patient => (
            <DotBadge style={styleOf(PATIENT_STATUS, patient.careStatus)} />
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

const CARDS: { key: keyof PatientSummary; label: string }[] = [
    { key: "totalPatients", label: "Total patients" },
    { key: "awaitingAssessment", label: "Awaiting assessment" },
    { key: "activeCare", label: "Active care" },
];

function PatientFigures() {
    const query = useQuery(patientsQueries.summary());
    if (query.isError && !query.data)
        return (
            <section
                aria-label="Patient figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the patient figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup aria-label="Patient figures">
            {CARDS.map(({ key, label }) => (
                <MetricCard
                    key={key}
                    label={label}
                    loading={query.isPending}
                    value={query.data?.[key] ?? 0}
                    labelClassName="text-base leading-[normal]"
                />
            ))}
        </MetricGroup>
    );
}

/**
 * Patient Management (spec 0031, Figma nodes 4458:48014 and 4458:48125): three
 * figures and the patients.
 */
export function PatientsScreen() {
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
                <PatientFigures />
                <div className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4">
                    <React.Suspense fallback={<TableFallback />}>
                        <PatientsTable />
                    </React.Suspense>
                </div>
            </div>
        </div>
    );
}

/** The tab or the filter names the one status the API takes, never both. */
function PatientsTable() {
    const params = useTableParams({
        prefix: "patients",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const tab = TABS.find(t => t.value === params.tab);
    const status =
        params.filters.status ??
        (tab && "status" in tab ? tab.status : undefined);
    // Names and phone numbers stay out of the URL (`table-filters.ts`).
    const [draft, setDraft] = React.useState("");
    const settled = useDebounce(draft.trim(), SEARCH_DELAY_MS);
    const search = draft.trim() && settled; // Clearing the box acts at once.
    const query = useQuery(
        patientsQueries.list({
            ...(status ? { status } : {}),
            ...(search ? { search } : {}),
            page: params.page - 1,
            size: PAGE_SIZE,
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
        <SegmentTabs
            label="Care status"
            tabs={TABS}
            value={params.tab}
            onValueChange={next =>
                params.setView({ tab: next, filters: { status: null } })
            }
            className="px-6"
            actions={
                <>
                    <div className="relative w-full sm:w-80">
                        <SearchIcon
                            aria-hidden="true"
                            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                        />
                        <Input
                            type="search"
                            aria-label="Search patients"
                            placeholder="Search by name, ID, email or phone"
                            autoComplete="off"
                            maxLength={SEARCH_MAX}
                            value={draft}
                            onChange={event => {
                                setDraft(event.target.value);
                                if (params.page > 1) params.setPage(1);
                            }}
                            className="h-9 pl-9"
                        />
                    </div>
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={filters =>
                            params.setView({
                                filters,
                                ...(filters.status ? { tab: "all" } : {}),
                            })
                        }
                        title="Filter patients"
                    >
                        {formik => (
                            <SelectField
                                label="Status"
                                placeholder="Any status"
                                options={STATUS_OPTIONS}
                                field={formik.getFieldProps("status")}
                                meta={formik.getFieldMeta("status")}
                                helpers={formik.getFieldHelpers("status")}
                            />
                        )}
                    </FiltersPopover>
                </>
            }
        >
            <DataTable
                embedded
                className="-mx-6"
                label="Patients"
                columns={COLUMNS}
                data={query.data?.items ?? []}
                getRowId={patient => patient.id}
                getRowHref={patient => patientPath(patient.id)}
                getRowLabel={nameOf}
                page={params.page}
                totalPages={totalPages ?? 0}
                onPageChange={params.setPage}
                pageSize={PAGE_SIZE}
                alwaysShowPagination
                sort={null}
                onSortChange={() => {}}
                status={toTableStatus(query)}
                onRetry={() => void query.refetch()}
                empty={{
                    icon: UserGroupSolidIcon,
                    title: "No patients yet",
                    text: "No patients have been added yet. Register a patient to start managing their care records and clinical information.",
                    action: <AddPatientLink variant="secondary" />,
                }}
                hasActiveFilters={params.hasActiveFilters || search !== ""}
                onClearFilters={() => {
                    setDraft("");
                    void params.clearAll();
                }}
                viewKey={`${params.viewKey}|${search}`}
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
