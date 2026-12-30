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
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import {
    ContentTypeChips,
    COURSES_PATH,
    HeaderText,
    LIST_HEADER,
    StaffTypeChips,
} from "@/features/training/components/TrainingBits";
import { BookOpenSolidIcon } from "@/features/training/icons";
import { useCoursesStub } from "@/features/training/stubs/courses";
import {
    CONTENT_TYPE_KEYS,
    CONTENT_TYPES,
    COURSE_STATUS,
    STAFF_TYPE_KEYS,
    STAFF_TYPES,
    staffTypeLabels,
} from "@/features/training/trainingLabels";
import type { Course } from "@/features/training/types";
import { cn } from "@/lib/utils";

const TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "draft", label: "Draft", status: "DRAFT" },
    { value: "archived", label: "Archived", status: "ARCHIVED" },
] as const;

const FILTERS = {
    content: tableFilter.manyOf(CONTENT_TYPE_KEYS),
    staff: tableFilter.manyOf(STAFF_TYPE_KEYS),
};

const CONTENT_OPTIONS = CONTENT_TYPE_KEYS.map(value => ({
    value,
    label: CONTENT_TYPES[value],
}));
const STAFF_OPTIONS = STAFF_TYPE_KEYS.map(value => ({
    value,
    label: STAFF_TYPES[value],
}));

const PAGE_SIZE = 5; // as the Figma table

const COLUMNS: DataTableColumn<Course>[] = [
    {
        id: "name",
        header: "Course Name & Description",
        cell: course => (
            <span className="flex min-w-0 flex-col">
                <span className="text-foreground truncate text-base leading-[normal]">
                    {course.name}
                </span>
                <span className="text-muted-foreground truncate leading-[normal] font-normal">
                    {course.description || "No description yet"}
                </span>
            </span>
        ),
        rowLink: true,
        // Takes the space the other columns leave, and cuts long text.
        className: "w-full max-w-0 min-w-64",
    },
    {
        id: "content",
        header: "Content Type",
        cell: course =>
            course.contentTypes.length > 0 ? (
                <ContentTypeChips types={course.contentTypes} />
            ) : (
                <NotYet label="No content yet" />
            ),
    },
    {
        id: "staff",
        header: "Required Staff Type",
        cell: course =>
            course.staffTypes.length > 0 ? (
                <StaffTypeChips labels={staffTypeLabels(course.staffTypes)} />
            ) : (
                <NotYet label="No staff types yet" />
            ),
        className: "min-w-64",
    },
    {
        id: "pass",
        header: "Pass Mark",
        cell: course => (
            <span className="text-base tabular-nums">
                {course.passMark === null ? (
                    <NotYet label="No pass mark" />
                ) : (
                    `${course.passMark}%`
                )}
            </span>
        ),
    },
    {
        id: "status",
        header: "Status",
        cell: course => (
            <StatusBadge status={course.status} styles={COURSE_STATUS} />
        ),
    },
];

function CreateCourseLink({
    variant,
    children,
}: {
    variant: "primary" | "secondary";
    children: string;
}) {
    return (
        <Can permission="TRAINING_LMS.write">
            <Link
                href={`${COURSES_PATH}/new`}
                className={cn(
                    buttonVariants({
                        variant,
                        size: variant === "primary" ? "lg" : "sm",
                    }),
                    "font-semibold",
                    variant === "primary" && "text-base",
                )}
            >
                <PlusIcon
                    aria-hidden="true"
                    className={variant === "primary" ? "size-6" : "size-5"}
                />
                {children}
            </Link>
        </Can>
    );
}

/**
 * LMS Course & Content Management (spec 0030, Figma nodes 4458:38904 and
 * 4458:39009): three figures and the course table. UI only.
 */
export function CoursesScreen() {
    const courses = useCoursesStub(); // STUB: becomes the course list query
    const count = (status: Course["status"]) =>
        courses.filter(course => course.status === status).length;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={LIST_HEADER}
                title="LMS Course & Content Management"
                description={
                    <HeaderText className="max-w-171">
                        Create training courses, manage video, document, and
                        assessment content, and assign required training to
                        carer staff types.
                    </HeaderText>
                }
                actions={
                    <CreateCourseLink variant="primary">
                        Create Courses
                    </CreateCourseLink>
                }
            />

            <div className="flex flex-col gap-6">
                <MetricGroup>
                    <MetricCard
                        label="Total courses"
                        value={courses.length}
                        unit={courses.length === 1 ? "course" : "courses"}
                        hint="Across active & draft catalog"
                        labelClassName="text-base leading-[normal]"
                    />
                    <MetricCard
                        label="Active in matrix"
                        value={count("ACTIVE")}
                        hint="Mapped to carer staff types"
                        labelClassName="text-base leading-[normal]"
                    />
                    <MetricCard
                        label="Draft courses"
                        value={count("DRAFT")}
                        hint="Incomplete or pending publish"
                        labelClassName="text-base leading-[normal]"
                    />
                </MetricGroup>

                <section
                    aria-label="Course catalog"
                    className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4"
                >
                    <React.Suspense fallback={<TableFallback />}>
                        <CoursesTable courses={courses} />
                    </React.Suspense>
                </section>
            </div>
        </div>
    );
}

/** STUB: rows are filtered and paged here until the endpoint does it. */
function CoursesTable({ courses }: { courses: readonly Course[] }) {
    const params = useTableParams({
        prefix: "courses",
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });

    const tab = TABS.find(t => t.value === params.tab);
    const { content, staff } = params.filters;
    const visible = courses.filter(course => {
        if (tab && "status" in tab && course.status !== tab.status)
            return false;
        if (
            content.length > 0 &&
            !course.contentTypes.some(type => content.includes(type))
        )
            return false;
        return (
            staff.length === 0 ||
            course.staffTypes.some(type => staff.includes(type))
        );
    });

    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <SegmentTabs
            label="Course status"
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
                    title="Filter courses"
                >
                    {formik => (
                        <div className="flex flex-col gap-5">
                            <CheckboxGroupField
                                label="Content type"
                                columns={2}
                                options={CONTENT_OPTIONS}
                                field={formik.getFieldProps("content")}
                                meta={formik.getFieldMeta("content")}
                                helpers={formik.getFieldHelpers("content")}
                            />
                            <CheckboxGroupField
                                label="Required staff type"
                                columns={2}
                                options={STAFF_OPTIONS}
                                field={formik.getFieldProps("staff")}
                                meta={formik.getFieldMeta("staff")}
                                helpers={formik.getFieldHelpers("staff")}
                            />
                        </div>
                    )}
                </FiltersPopover>
            }
        >
            <DataTable
                embedded
                className="-mx-6"
                label="Courses"
                columns={COLUMNS}
                data={visible.slice(start, start + PAGE_SIZE)}
                getRowId={course => course.id}
                getRowHref={course => `${COURSES_PATH}/${course.id}`}
                getRowLabel={course => course.name}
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
                    icon: BookOpenSolidIcon,
                    title: "No LMS course yet",
                    text: "Create your first LMS course to add learning materials and assign training to relevant staff types.",
                    action: (
                        <CreateCourseLink variant="secondary">
                            Create course
                        </CreateCourseLink>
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
                Loading courses
            </span>
            <Skeleton className="h-9 w-80" />
            <Skeleton className="h-80 w-full" />
        </div>
    );
}
