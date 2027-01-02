"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowUpRightIcon, EyeIcon, PencilIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StateBadge } from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { Can } from "@/features/permissions/components/Can";
import { trainingQueries } from "@/features/training/api/trainingQueries";
import { MaterialList } from "@/features/training/components/courses/MaterialList";
import { QuestionsSheet } from "@/features/training/components/courses/QuestionsSheet";
import {
    AuditTrail,
    COURSES_PATH,
    DETAIL_HEADER,
    DetailCard,
    Details,
    StaffTypeChips,
    trainingBreadcrumb,
} from "@/features/training/components/TrainingBits";
import {
    useMoveCourse,
    type CourseMove,
} from "@/features/training/hooks/useMoveCourse";
import { ArchiveCourseIcon } from "@/features/training/icons";
import {
    listText,
    missingFrom,
    publishText,
    toRows,
    validityText,
} from "@/features/training/lib/courses";
import { COURSE_STATUS, percentText } from "@/features/training/trainingLabels";
import type { CourseDetail } from "@/features/training/types";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

/** A course's page. An unknown id shows the not found page. */
export function CourseDetailScreen({ courseId }: { courseId: string }) {
    const query = useQuery(trainingQueries.course(courseId));
    return (
        <RecordPage query={query} label="this course">
            {course => <CourseRecord course={course} />}
        </RecordPage>
    );
}

/**
 * One course (spec 0030, Figma nodes 4458:38630 and 4458:38767): its details,
 * materials, staff types, assessment and audit log. An archived course is read
 * only.
 */
function CourseRecord({ course }: { course: CourseDetail }) {
    const moveCourse = useMoveCourse(course.id);
    // What the question describes. It keeps its words while it closes.
    const [asked, setAsked] = React.useState<{
        course: CourseDetail;
        move: CourseMove;
    } | null>(null);
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [questionsOpen, setQuestionsOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const draft = course.status === "DRAFT";
    const staffTypes = course.staffTypes.map(({ name }) => name);
    const subtitle = [
        staffTypes.join(", "),
        course.completionRate != null &&
            `Completion rate: ${percentText(course.completionRate)}`,
        `${course.assignedCarers} assigned ${course.assignedCarers === 1 ? "carer" : "carers"}`,
    ].filter(Boolean);

    const ask = (move: CourseMove) => {
        const missing = move === "publish" ? missingFrom(course) : [];
        if (missing.length > 0) {
            notify.warning(
                "Finish this course first",
                `It still needs ${listText(missing)}.`,
            );
            return;
        }
        setAsked({ course, move });
        setConfirmOpen(true);
    };

    const editLink = (
        <Link
            href={`${COURSES_PATH}/edit/${encodeURIComponent(course.id)}`}
            className={cn(
                buttonVariants({
                    variant: draft ? "secondary" : "primary",
                    size: "lg",
                }),
                "font-semibold",
                draft ? "px-3" : "text-base",
            )}
        >
            <PencilIcon
                aria-hidden="true"
                className={draft ? "size-5" : "size-6"}
            />
            Edit
        </Link>
    );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={DETAIL_HEADER}
                breadcrumb={trainingBreadcrumb("courses", "LMS course detail")}
                title={course.name}
                titleRef={titleRef}
                titleAddon={
                    <StateBadge styles={COURSE_STATUS} value={course.status} />
                }
                description={
                    <span className="block text-base leading-[normal]">
                        {subtitle.join(" • ")}
                    </span>
                }
                actions={
                    <Can permission="TRAINING_LMS.write">
                        <div className="flex items-center gap-4">
                            {draft && (
                                <>
                                    {editLink}
                                    <Button
                                        size="lg"
                                        className="text-base font-semibold"
                                        onClick={() => ask("publish")}
                                    >
                                        <ArrowUpRightIcon
                                            aria-hidden="true"
                                            className="size-6"
                                        />
                                        Publish
                                    </Button>
                                </>
                            )}
                            {course.status === "ACTIVE" && (
                                <>
                                    <Button
                                        variant="secondary"
                                        size="lg"
                                        className="px-3 font-semibold"
                                        onClick={() => ask("archive")}
                                    >
                                        <ArchiveCourseIcon className="size-5" />
                                        Archive
                                    </Button>
                                    {editLink}
                                </>
                            )}
                        </div>
                    </Can>
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard title="Course information">
                        <Details
                            columns={2}
                            items={[
                                { label: "Course name", value: course.name },
                                {
                                    label: "Recertification validity",
                                    value: validityText(course.validityMonths),
                                },
                                {
                                    label: "Content items",
                                    value: course.materials.length,
                                },
                                {
                                    label: "Assigned staff types",
                                    value: course.staffTypes.length,
                                },
                                {
                                    label: "Assigned carers",
                                    value: course.assignedCarers,
                                },
                                {
                                    label: "Completion rate",
                                    value:
                                        course.completionRate == null
                                            ? "No completions yet"
                                            : percentText(
                                                  course.completionRate,
                                              ),
                                },
                                {
                                    label: "Course description",
                                    value: course.description || null,
                                    wide: true,
                                },
                            ]}
                        />
                    </DetailCard>

                    <DetailCard title="Course materials">
                        <MaterialList materials={course.materials} />
                    </DetailCard>
                </div>

                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard
                        title="Assigned staff types"
                        className="gap-4.25"
                    >
                        {staffTypes.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No staff types yet.
                            </p>
                        ) : (
                            <StaffTypeChips size="md" labels={staffTypes} />
                        )}
                    </DetailCard>

                    <DetailCard
                        title="Assessment settings"
                        className="rounded-xl"
                    >
                        <dl className="flex flex-col gap-5">
                            <div className="flex flex-col gap-1.5">
                                <dt className="text-muted-foreground text-sm leading-[normal]">
                                    Attempts allowed
                                </dt>
                                <dd className="text-foreground text-base leading-[normal] font-medium">
                                    {course.maxAttempts}
                                </dd>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <dt className="text-muted-foreground text-sm leading-[normal]">
                                    Questions
                                </dt>
                                <dd className="text-foreground text-base leading-[normal] font-medium">
                                    {course.questions.length}
                                </dd>
                            </div>
                        </dl>
                        <PassMark value={course.passMark} />
                        <Button
                            variant="secondary"
                            size="sm"
                            className="self-end px-3 font-semibold"
                            onClick={() => setQuestionsOpen(true)}
                        >
                            <EyeIcon aria-hidden="true" className="size-5" />
                            View assessment
                        </Button>
                    </DetailCard>

                    <DetailCard title="Audit log" className="gap-4.25">
                        <AuditTrail history={course.history} />
                    </DetailCard>
                </div>
            </div>

            <QuestionsSheet
                open={questionsOpen}
                onOpenChange={setQuestionsOpen}
                subject={course.name}
                questions={toRows(course.questions)}
            />
            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                {...(asked?.move === "archive"
                    ? {
                          tone: "warning",
                          title: "Archive course?",
                          description: `${asked.course.name} leaves the carer app and the matrix. You cannot undo this here.`,
                          confirmLabel: "Archive",
                      }
                    : {
                          tone: "info",
                          title: "Publish course?",
                          description:
                              asked &&
                              publishText(
                                  asked.course.name,
                                  asked.course.staffTypes.map(
                                      ({ name }) => name,
                                  ),
                                  asked.course.validityMonths,
                              ),
                          confirmLabel: "Publish",
                      })}
                returnFocusTo={titleRef}
                // Closes whatever happens: the page then shows the newest record.
                onConfirm={async () => {
                    if (asked) await moveCourse(asked.course, asked.move);
                }}
            />
        </div>
    );
}

/** The pass mark in the Figma's greyed out box: shown here, changed in Edit. */
function PassMark({ value }: { value: number }) {
    const id = React.useId();
    return (
        <div className="flex flex-col gap-1">
            <label
                htmlFor={id}
                className="text-foreground text-sm leading-[normal] font-medium"
            >
                Assessment Pass Mark (%)
            </label>
            <div className="relative">
                <Input
                    id={id}
                    value={value}
                    readOnly
                    disabled
                    className="disabled:bg-pressed disabled:text-subtle-foreground h-12 rounded-sm px-3"
                />
                <span
                    aria-hidden="true"
                    className="text-subtle-foreground absolute inset-y-0 right-3 flex items-center text-sm"
                >
                    %
                </span>
            </div>
        </div>
    );
}
