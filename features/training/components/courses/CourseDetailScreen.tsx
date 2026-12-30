"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
    ArchiveRestoreIcon,
    ArrowUpRightIcon,
    EyeIcon,
    PencilIcon,
} from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { QuestionsSheet } from "@/features/training/components/courses/QuestionsSheet";
import {
    AuditTrail,
    COURSES_PATH,
    DETAIL_HEADER,
    DetailCard,
    Details,
    FileTypeIcon,
    PlainBadge,
    StaffTypeChips,
    trainingBreadcrumb,
} from "@/features/training/components/TrainingBits";
import { ArchiveCourseIcon } from "@/features/training/icons";
import {
    setCourseStatusStub,
    useCoursesStub,
} from "@/features/training/stubs/courses";
import {
    COURSE_STATUS,
    formatFileSize,
    missingFrom,
    STAFF_TYPES,
    staffTypeLabels,
} from "@/features/training/trainingLabels";
import type { Course, CourseStatus } from "@/features/training/types";
import { formatPercent } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

type Move = {
    /** The button and the dialog's confirm button. */
    label: string;
    to: CourseStatus;
    tone: "info" | "warning";
    title: string;
    text: (name: string) => string;
    audit: string;
    done: [title: string, text: (name: string) => string];
};

/** What the status button does next, by the status the course has now. */
const MOVES: Record<CourseStatus, Move> = {
    DRAFT: {
        label: "Publish",
        to: "ACTIVE",
        tone: "info",
        title: "Publish course?",
        text: name => `${name} becomes required for its assigned staff types.`,
        audit: "Course published",
        done: ["Course published", name => `${name} is now active.`],
    },
    ACTIVE: {
        label: "Archive",
        to: "ARCHIVED",
        tone: "warning",
        title: "Archive course?",
        text: name =>
            `${name} stays on existing training records but is no longer assigned to carers.`,
        audit: "Course archived",
        done: [
            "Course archived",
            name => `${name} is no longer assigned to carers.`,
        ],
    },
    ARCHIVED: {
        label: "Restore",
        to: "ACTIVE",
        tone: "info",
        title: "Restore course?",
        text: name => `${name} becomes required for its staff types again.`,
        audit: "Course restored",
        done: ["Course restored", name => `${name} is active again.`],
    },
};

/** A course's page. An unknown id shows the not found page. */
export function CourseDetailScreen({ courseId }: { courseId: string }) {
    const course = useCoursesStub().find(item => item.id === courseId); // STUB: becomes the course detail query
    if (!course) notFound();
    return <CourseDetail course={course} />;
}

/** Name, details, size and state for each thing the course holds. */
function materialsOf(course: Course) {
    const withoutExtension = (name: string) => name.replace(/\.[^.]+$/, "");
    const extension = (name: string) =>
        (name.split(".").pop() ?? "").toUpperCase();
    const { video, document, assessment } = course;
    const count = assessment?.questions.length ?? 0;
    return [
        ...(video
            ? [
                  {
                      kind: "VIDEO",
                      name: withoutExtension(video.name),
                      meta: [
                          "Video",
                          video.minutes && `${video.minutes} minutes`,
                          formatFileSize(video.sizeBytes),
                      ],
                      state: "Uploaded",
                  },
              ]
            : []),
        ...(document
            ? [
                  {
                      kind: extension(document.name),
                      name: withoutExtension(document.name),
                      meta: [
                          extension(document.name),
                          formatFileSize(document.sizeBytes),
                      ],
                      state: "Uploaded",
                  },
              ]
            : []),
        ...(assessment
            ? [
                  {
                      kind: "TXT",
                      name: assessment.title || "Untitled assessment",
                      meta: [
                          "Assessment",
                          `${count} ${count === 1 ? "question" : "questions"}`,
                      ],
                      state: course.status === "DRAFT" ? "Draft" : "Published",
                  },
              ]
            : []),
    ];
}

/**
 * One course (spec 0030, Figma nodes 4458:38630 and 4458:38767): its details,
 * materials, staff types, assessment and audit log. UI only.
 */
function CourseDetail({ course }: { course: Course }) {
    const user = useAppSelector(selectUser);
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [questionsOpen, setQuestionsOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    // The dialog keeps its words while it closes, after the status has moved.
    const [move, setMove] = React.useState(MOVES[course.status]);

    const draft = course.status === "DRAFT";
    const { assessment } = course;
    const materials = materialsOf(course);
    const subtitle = [
        course.staffTypes.length > 0 &&
            staffTypeLabels(course.staffTypes).join(", "),
        course.completionRate !== null &&
            `Completion rate: ${formatPercent(course.completionRate)}`,
        `${course.assignedCarers} assigned carers`,
    ].filter(Boolean);

    const askToMove = () => {
        const missing = draft ? missingFrom(course) : [];
        if (missing.length > 0) {
            notify.warning(
                "Finish this course first",
                `It still needs ${new Intl.ListFormat("en-GB").format(missing)}.`,
            );
            return;
        }
        setMove(MOVES[course.status]);
        setConfirmOpen(true);
    };

    const statusButton = (
        <Button
            variant={draft ? "primary" : "secondary"}
            size="lg"
            className={cn("font-semibold", draft ? "text-base" : "px-3")}
            onClick={askToMove}
        >
            {course.status === "DRAFT" ? (
                <ArrowUpRightIcon aria-hidden="true" className="size-6" />
            ) : course.status === "ACTIVE" ? (
                <ArchiveCourseIcon className="size-5" />
            ) : (
                <ArchiveRestoreIcon aria-hidden="true" className="size-5" />
            )}
            {MOVES[course.status].label}
        </Button>
    );
    const editLink = (
        <Link
            href={`${COURSES_PATH}/edit/${course.id}`}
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
                    <StatusBadge
                        status={course.status}
                        styles={COURSE_STATUS}
                    />
                }
                description={
                    <span className="block text-base leading-[normal]">
                        {subtitle.join(" • ")}
                    </span>
                }
                actions={
                    <Can permission="TRAINING_LMS.write">
                        <div className="flex items-center gap-4">
                            {draft ? editLink : statusButton}
                            {draft ? statusButton : editLink}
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
                                    value:
                                        course.validityMonths &&
                                        `${course.validityMonths} Months`,
                                },
                                {
                                    label: "Content items",
                                    value: materials.length,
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
                                        course.completionRate === null
                                            ? "No completions yet"
                                            : formatPercent(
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
                        {materials.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No materials yet. Edit the course to add them.
                            </p>
                        ) : (
                            <ul className="flex flex-col gap-5">
                                {materials.map(item => (
                                    <li
                                        key={item.kind + item.name}
                                        className="flex items-start gap-3"
                                    >
                                        <FileTypeIcon kind={item.kind} />
                                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                                            <span className="text-foreground text-base leading-[normal] font-medium wrap-break-word">
                                                {item.name}
                                            </span>
                                            <span className="text-muted-foreground text-sm leading-[normal]">
                                                {item.meta
                                                    .filter(Boolean)
                                                    .join(" • ")}
                                            </span>
                                        </span>
                                        <PlainBadge
                                            tone={
                                                item.state === "Draft"
                                                    ? "warning"
                                                    : "success"
                                            }
                                        >
                                            {item.state}
                                        </PlainBadge>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </DetailCard>
                </div>

                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard
                        title="Assigned staff types"
                        className="gap-4.25"
                    >
                        {course.staffTypes.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No staff types yet.
                            </p>
                        ) : (
                            <StaffTypeChips
                                size="md"
                                labels={course.staffTypes.map(
                                    id => STAFF_TYPES[id],
                                )}
                            />
                        )}
                    </DetailCard>

                    {assessment && (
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
                                        {assessment.attempts ?? "Not provided"}
                                    </dd>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <dt className="text-muted-foreground text-sm leading-[normal]">
                                        Assessment status
                                    </dt>
                                    <dd className="flex">
                                        <Badge
                                            tone={
                                                COURSE_STATUS[course.status]
                                                    .tone
                                            }
                                            className="h-5 font-semibold"
                                        >
                                            {COURSE_STATUS[course.status].label}
                                        </Badge>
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
                                <EyeIcon
                                    aria-hidden="true"
                                    className="size-5"
                                />
                                View assessment
                            </Button>
                        </DetailCard>
                    )}

                    <DetailCard title="Audit log" className="gap-4.25">
                        <AuditTrail entries={course.audit} />
                    </DetailCard>
                </div>
            </div>

            {assessment && (
                <QuestionsSheet
                    open={questionsOpen}
                    onOpenChange={setQuestionsOpen}
                    subject={assessment.title || course.name}
                    questions={assessment.questions}
                />
            )}
            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                tone={move.tone}
                title={move.title}
                description={move.text(course.name)}
                confirmLabel={move.label}
                returnFocusTo={titleRef}
                onConfirm={async () => {
                    await setCourseStatusStub(
                        course.id,
                        move.to,
                        move.audit,
                        user?.fullName ?? "Tenant admin",
                    ); // STUB: becomes the publish, archive or restore mutation
                    notify.success(move.done[0], move.done[1](course.name));
                }}
            />
        </div>
    );
}

/** The pass mark in the Figma's greyed out box: shown here, changed in Edit. */
function PassMark({ value }: { value: number | null }) {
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
                    value={value ?? "Not set"}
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
