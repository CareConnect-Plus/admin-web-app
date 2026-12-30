"use client";

import * as React from "react";
import Link from "next/link";
import { DownloadIcon } from "lucide-react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import {
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    useTableParams,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { EmptyState, NoResults } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    HeaderText,
    LIST_HEADER,
    MATRIX_PATH,
    PlainBadge,
} from "@/features/training/components/TrainingBits";
import { BookOpenSolidIcon } from "@/features/training/icons";
import { MATRIX_STUB } from "@/features/training/stubs/matrix";
import {
    complianceBadges,
    complianceOf,
    STAFF_TYPE_KEYS,
    STAFF_TYPES,
} from "@/features/training/trainingLabels";
import type { MatrixCarer } from "@/features/training/types";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatPercent } from "@/lib/format";

type Counts = ReturnType<typeof complianceOf>;

const TABS: {
    value: string;
    label: string;
    match?: (counts: Counts) => boolean;
}[] = [
    { value: "all", label: "All" },
    {
        value: "compliant",
        label: "Fully compliant",
        match: c => c.overdue + c.expiring === 0,
    },
    { value: "overdue", label: "Overdue", match: c => c.overdue > 0 },
    { value: "expiring", label: "Expiring", match: c => c.expiring > 0 },
];

const FILTERS = { staff: tableFilter.manyOf(STAFF_TYPE_KEYS) };
const STAFF_OPTIONS = STAFF_TYPE_KEYS.map(value => ({
    value,
    label: STAFF_TYPES[value],
}));

const PAGE_SIZE = 6; // two full rows of cards

const CSV: CsvColumn<MatrixCarer>[] = [
    { header: "Carer", value: carer => carer.fullName },
    { header: "Staff type", value: carer => STAFF_TYPES[carer.staffType] },
    {
        header: "Compliance rate",
        value: carer => formatPercent(complianceOf(carer).rate),
    },
    { header: "Required", value: carer => complianceOf(carer).required },
    { header: "Completed", value: carer => complianceOf(carer).completed },
    { header: "Expiring", value: carer => complianceOf(carer).expiring },
    { header: "Overdue", value: carer => complianceOf(carer).overdue },
];

/**
 * Training Matrix & Compliance Dashboard (spec 0030, Figma nodes 4458:37923
 * and 4458:38052): four figures and a card for each carer. UI only.
 */
export function MatrixScreen({
    carers = MATRIX_STUB, // STUB: becomes the training matrix query
}: {
    carers?: readonly MatrixCarer[];
}) {
    const counts = carers.map(complianceOf);
    const carersWith = (key: "overdue" | "expiring") =>
        counts.filter(c => c[key] > 0).length;
    const compliant = counts.filter(c => c.overdue + c.expiring === 0).length;
    const courses = new Set(
        carers.flatMap(carer => carer.transcripts.map(t => t.course)),
    );
    const staffTypes = new Set(carers.map(carer => carer.staffType));
    const sum = (key: "overdue" | "expiring") =>
        counts.reduce((total, c) => total + c[key], 0);

    return (
        <div className="flex flex-col gap-8">
            {/* The export takes the table's tab and filters, so both read the URL. */}
            <React.Suspense fallback={<MatrixHeader onExport={() => {}} />}>
                <HeaderWithExport carers={carers} />
            </React.Suspense>

            <MetricGroup className="lg:grid-cols-2 xl:grid-cols-4">
                <MatrixMetric
                    label="Overall compliance rate"
                    value={carers.length === 0 ? 0 : compliant / carers.length}
                    percent
                    hint={`${compliant} of ${carers.length} carers fully compliant`}
                />
                <MatrixMetric
                    label="Overdue training"
                    value={sum("overdue")}
                    hint={`Across ${carersWith("overdue")} carers needing attention`}
                />
                <MatrixMetric
                    label="Expiring within 30 days"
                    value={sum("expiring")}
                    hint={`Reminders sent to ${carersWith("expiring")} carers`}
                />
                <MatrixMetric
                    label="Required courses mapped"
                    value={courses.size}
                    hint={`Across ${staffTypes.size} staff types (Matrix active)`}
                />
            </MetricGroup>

            <section
                aria-label="Training matrix"
                className="border-border bg-card flex flex-col rounded-xl border py-6"
            >
                <React.Suspense fallback={<MatrixFallback />}>
                    <MatrixCards carers={carers} />
                </React.Suspense>
            </section>
        </div>
    );
}

function MatrixMetric({
    percent,
    ...props
}: {
    label: string;
    value: number;
    hint: string;
    percent?: boolean;
}) {
    return (
        <MetricCard
            {...props}
            format={percent ? "percent" : "number"}
            // "50.0%", but a plain "0%" with nothing to count, as drawn.
            digits={props.value === 0 ? 0 : 1}
            className="rounded-lg shadow-none"
            labelClassName="text-base leading-[normal] font-normal"
            // One line at the Figma width, as drawn; narrower screens wrap.
            hintClassName="leading-[normal] min-[1440px]:whitespace-nowrap"
        />
    );
}

/** The tab, filter and page in the URL, and the carers they leave. */
function useMatrixView(carers: readonly MatrixCarer[]) {
    const params = useTableParams({
        prefix: "matrix",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const match = TABS.find(tab => tab.value === params.tab)?.match;
    const { staff } = params.filters;
    const visible = carers.filter(
        carer =>
            (!match || match(complianceOf(carer))) &&
            (staff.length === 0 || staff.includes(carer.staffType)),
    );
    return { params, visible };
}

function MatrixHeader({ onExport }: { onExport: () => void }) {
    return (
        <PageHeader
            className={LIST_HEADER}
            title="Training Matrix & Compliance Dashboard"
            description={
                <HeaderText>
                    Monitor required course completions, track overdue training
                    across carer staff types, and export reports.
                </HeaderText>
            }
            actions={
                <Button
                    size="lg"
                    className="text-base font-semibold"
                    onClick={onExport}
                >
                    <DownloadIcon aria-hidden="true" className="size-6" />
                    Export CSV
                </Button>
            }
        />
    );
}

function HeaderWithExport({ carers }: { carers: readonly MatrixCarer[] }) {
    const { visible } = useMatrixView(carers);
    return (
        <MatrixHeader
            onExport={() => downloadCsv("training-matrix.csv", CSV, visible)}
        />
    );
}

/** STUB: carers are filtered and paged here until the endpoint does it. */
function MatrixCards({ carers }: { carers: readonly MatrixCarer[] }) {
    const { params, visible } = useMatrixView(carers);
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <SegmentTabs
            label="Compliance status"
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
                    title="Filter carers"
                >
                    {formik => (
                        <CheckboxGroupField
                            label="Staff type"
                            columns={2}
                            options={STAFF_OPTIONS}
                            field={formik.getFieldProps("staff")}
                            meta={formik.getFieldMeta("staff")}
                            helpers={formik.getFieldHelpers("staff")}
                        />
                    )}
                </FiltersPopover>
            }
        >
            <p role="status" className="sr-only">
                {`${visible.length} ${visible.length === 1 ? "carer" : "carers"}`}
            </p>
            {visible.length > 0 ? (
                <ul
                    aria-label="Carers"
                    className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
                >
                    {visible.slice(start, start + PAGE_SIZE).map(carer => (
                        <li key={carer.id} className="flex min-w-0">
                            <CarerCard carer={carer} />
                        </li>
                    ))}
                </ul>
            ) : params.hasActiveFilters ? (
                <NoResults onClearFilters={params.clearAll} />
            ) : (
                <EmptyState
                    className="min-h-101 [&_p:first-of-type]:text-lg"
                    icon={BookOpenSolidIcon}
                    title="No training matrix available yet"
                    text="Create a course to define required courses and competency expectations for each staff type."
                />
            )}
            <Pagination
                page={params.page}
                totalPages={totalPages}
                onPageChange={params.setPage}
                label="Training matrix pages"
                alwaysShow
                className="pt-3"
            />
        </SegmentTabs>
    );
}

/** One carer, a link to their training record. */
function CarerCard({ carer }: { carer: MatrixCarer }) {
    const { rate, completed, required } = complianceOf(carer);
    return (
        <Link
            href={`${MATRIX_PATH}/${carer.id}`}
            className="border-border bg-card hover:border-input-hover focus-ring flex w-full min-w-0 flex-col gap-4 rounded-xl border p-4 transition-colors"
        >
            <span className="flex flex-wrap gap-3">
                {complianceBadges(carer).map(badge => (
                    <PlainBadge key={badge.label} tone={badge.tone}>
                        {badge.label}
                    </PlainBadge>
                ))}
            </span>
            <span className="flex min-w-0 flex-col gap-2">
                <span className="text-foreground truncate text-lg leading-[normal] font-bold">
                    {carer.fullName}
                </span>
                <span className="text-muted-foreground text-sm leading-[normal]">
                    {STAFF_TYPES[carer.staffType]}
                </span>
            </span>
            <span className="flex items-center justify-between gap-4 text-sm leading-[normal]">
                <span className="flex flex-col gap-1">
                    <span className="text-muted-foreground">
                        Compliance rate
                    </span>
                    <span className="text-foreground font-medium">
                        {formatPercent(rate)}
                    </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                    <span className="text-muted-foreground">
                        Completed courses
                    </span>
                    <span className="text-foreground font-medium">
                        {`${completed}/${required}`}
                    </span>
                </span>
            </span>
        </Link>
    );
}

function MatrixFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-5 px-6">
            <span role="status" className="sr-only">
                Loading the training matrix
            </span>
            <Skeleton className="h-9 w-80" />
            <Skeleton className="h-80 w-full" />
        </div>
    );
}
