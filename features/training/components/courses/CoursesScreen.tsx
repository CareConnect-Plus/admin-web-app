"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { buttonVariants } from "@/components/ui/button";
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
import { NotYet } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { trainingQueries } from "@/features/training/api/trainingQueries";
import {
    STAFF_FILTERS,
    StaffTypeFilter,
} from "@/features/training/components/StaffTypeFilter";
import {
    ContentTypeChips,
    COURSES_PATH,
    HeaderText,
    LIST_HEADER,
    StaffTypeChips,
} from "@/features/training/components/TrainingBits";
import { BookOpenSolidIcon } from "@/features/training/icons";
import { COURSE_STATUS } from "@/features/training/trainingLabels";
import type { CourseRow, CourseStatus } from "@/features/training/types";
import { cn } from "@/lib/utils";

const TABS: readonly ClinicalTab<CourseStatus>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "draft", label: "Draft", status: "DRAFT" },
    { value: "archived", label: "Archived", status: "ARCHIVED" },
];

const PAGE_SIZE = 5; // as the Figma table
const CARD = { labelClassName: "text-base leading-[normal]" };

const COLUMNS: DataTableColumn<CourseRow>[] = [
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
                <StaffTypeChips
                    labels={course.staffTypes.map(({ name }) => name)}
                />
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
                {`${course.passMark}%`}
            </span>
        ),
    },
    {
        id: "status",
        header: "Status",
        cell: course => (
            <StateBadge styles={COURSE_STATUS} value={course.status} />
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
 * 4458:39009): three figures and the course table.
 */
export function CoursesScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={LIST_HEADER}
                title="LMS Course & Content Management"
                description={
                    <HeaderText className="max-w-171">
                        Create training courses, manage video, reading, and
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
            <ListBoundary label="courses">
                <Courses />
            </ListBoundary>
        </div>
    );
}

function Courses() {
    const params = useTableParams({
        prefix: "courses",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: STAFF_FILTERS,
    });
    const search = useTableSearch(params);
    const { staff } = params.filters;
    const summary = useQuery(trainingQueries.courseSummary());
    const list = useQuery(
        trainingQueries.courses({
            ...listParams(TABS, params, search.search, PAGE_SIZE),
            ...(staff ? { staffTypeId: staff } : {}),
        }),
    );

    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="course figures"
                query={summary}
                figures={[
                    {
                        label: "Total courses",
                        value: s => s.total,
                        unit: s => (s.total === 1 ? "course" : "courses"),
                        hint: "Across the whole catalog",
                        card: CARD,
                    },
                    {
                        label: "Active in matrix",
                        value: s => s.activeInMatrix,
                        hint: "Mapped to carer staff types",
                        card: CARD,
                    },
                    {
                        label: "Draft courses",
                        value: s => s.draft,
                        hint: "Incomplete or pending publish",
                        card: CARD,
                    },
                ]}
            />
            <ClinicalList
                label="Courses"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search courses"
                tabs={TABS}
                tabsLabel="Course status"
                pageSize={PAGE_SIZE}
                filters={
                    <StaffTypeFilter params={params} title="Filter courses" />
                }
                columns={COLUMNS}
                getRowId={course => course.id}
                getRowHref={course =>
                    `${COURSES_PATH}/${encodeURIComponent(course.id)}`
                }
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
            />
        </>
    );
}
