"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EyeIcon, PlusIcon } from "lucide-react";

import { CheckboxCardGroupField } from "@/components/form/checkbox-card-group-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { ClashDialog, QuestionDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { trainingQueries } from "@/features/training/api/trainingQueries";
import { MaterialSheet } from "@/features/training/components/courses/MaterialSheet";
import { MaterialsField } from "@/features/training/components/courses/MaterialsField";
import { QuestionsSheet } from "@/features/training/components/courses/QuestionsSheet";
import {
    CARDS_CLASS,
    COURSES_PATH,
    DETAIL_HEADER,
    GROUP_CLASS,
    INPUT_CLASS,
    SELECT_CLASS,
    TEXTAREA_CLASS,
    trainingBreadcrumb,
} from "@/features/training/components/TrainingBits";
import {
    COURSE_DESCRIPTION_MAX,
    COURSE_NAME_MAX,
    NO_EXPIRY,
    useCourseFormController,
} from "@/features/training/hooks/useCourseFormController";
import { useSaveCourse } from "@/features/training/hooks/useSaveCourse";
import { useStaffTypes } from "@/features/training/hooks/useStaffTypes";
import {
    validityText,
    type MaterialRow,
} from "@/features/training/lib/courses";
import type { CourseDetail } from "@/features/training/types";
import { cn } from "@/lib/utils";

const VALIDITY_MONTHS = [6, 12, 24, 36];

/** The four usual lengths, a saved one that is none of them, and no expiry. */
const validityOptions = (saved: number | null | undefined) => [
    ...VALIDITY_MONTHS.concat(
        saved == null || VALIDITY_MONTHS.includes(saved) ? [] : saved,
    )
        .toSorted((a, b) => a - b)
        .map(months => ({
            value: String(months),
            label: validityText(months),
        })),
    { value: NO_EXPIRY, label: validityText(null) },
];

/** Edit Training Course. The Figma draws the button but not the form. */
export function EditCourseScreen({ courseId }: { courseId: string }) {
    const query = useQuery(trainingQueries.course(courseId));
    return (
        <RecordPage query={query} label="this course" fresh>
            {course => <EditCourse latest={course} />}
        </RecordPage>
    );
}

function EditCourse({ latest }: { latest: CourseDetail }) {
    const router = useRouter();
    // What the form opened with. A refresh never replaces what was typed.
    const [opened, setOpened] = React.useState({ course: latest, version: 0 });
    const { id, status } = opened.course;
    const readOnly = status !== "DRAFT" && status !== "ACTIVE";
    React.useEffect(() => {
        if (readOnly)
            router.replace(`${COURSES_PATH}/${encodeURIComponent(id)}`);
    }, [readOnly, router, id]);
    if (readOnly) return null;
    return (
        <CourseFormScreen
            key={opened.version}
            course={opened.course}
            onReload={course =>
                setOpened(({ version }) => ({ course, version: version + 1 }))
            }
        />
    );
}

/**
 * Create Training Course (spec 0030, Figma nodes 4458:39081, 4458:39177,
 * 4458:39303 and 4458:39419), or Edit when `course` is given. The API takes
 * links and text, so there are no upload boxes.
 */
export function CourseFormScreen({
    course = null,
    onReload = () => {},
}: {
    course?: CourseDetail | null;
    /** Starts the form again from the newest course. */
    onReload?: (now: CourseDetail) => void;
}) {
    const [questionsOpen, setQuestionsOpen] = React.useState(false);
    const [material, setMaterial] = React.useState<MaterialRow | "new" | null>(
        null,
    );
    const addMaterialRef = React.useRef<HTMLButtonElement>(null);
    const formRef = React.useRef<HTMLDivElement>(null);
    const questionsErrorId = React.useId();
    const back = course
        ? `${COURSES_PATH}/${encodeURIComponent(course.id)}`
        : COURSES_PATH;
    // An active course is saved as it is; only drafts can stay unfinished.
    const canDraft = course?.status !== "ACTIVE";

    const staffTypes = useStaffTypes(course?.staffTypes);
    const { save, clashDialog, questionDialog } = useSaveCourse({
        opened: course,
        nameOf: staffTypes.nameOf,
        onReload,
    });
    const { formik, saveDraft, refused, isLoading } = useCourseFormController({
        course,
        onSave: save,
    });
    const { materials, questions, name } = formik.values;
    const errorOf = (field: "materials" | "questions") =>
        formik.touched[field] && formik.errors[field]
            ? String(formik.errors[field])
            : undefined;
    const questionsError = errorOf("questions");

    const onSaveDraft = async () => {
        const stoppedBy = await saveDraft();
        if (stoppedBy)
            formRef.current
                ?.querySelector<HTMLInputElement>(`input[name="${stoppedBy}"]`)
                ?.focus();
    };

    const keepMaterial = (next: MaterialRow) => {
        void formik.setFieldValue(
            "materials",
            materials.some(({ key }) => key === next.key)
                ? materials.map(item => (item.key === next.key ? next : item))
                : [...materials, next],
        );
        setMaterial(null);
    };

    return (
        <div ref={formRef} className="flex flex-col gap-8">
            <PageHeader
                className={DETAIL_HEADER}
                breadcrumb={trainingBreadcrumb(
                    "courses",
                    course ? "Edit training course" : "Create training course",
                )}
                title={
                    course ? "Edit Training Course" : "Create Training Course"
                }
                description={
                    <span className="block text-base leading-[normal]">
                        Add the course details, videos and reading, build the
                        assessment, and choose who must take it.
                    </span>
                }
            />
            <Form formik={formik} className="gap-8">
                <div className="grid items-start gap-5 xl:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-5">
                        <FormCard title="Course Information">
                            <TextField
                                label="Course Name"
                                placeholder="Enter course name"
                                autoComplete="off"
                                maxLength={Math.max(
                                    COURSE_NAME_MAX,
                                    course?.name.length ?? 0,
                                )}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("name")}
                                meta={formik.getFieldMeta("name")}
                            />
                            <TextareaField
                                label="Course Description"
                                placeholder="Enter course description"
                                rows={1}
                                maxLength={Math.max(
                                    COURSE_DESCRIPTION_MAX,
                                    course?.description?.length ?? 0,
                                )}
                                className={`${TEXTAREA_CLASS} **:data-[slot=textarea]:field-sizing-content **:data-[slot=textarea]:min-h-12 **:data-[slot=textarea]:py-3 **:data-[slot=textarea]:leading-[normal]`}
                                field={formik.getFieldProps("description")}
                                meta={formik.getFieldMeta("description")}
                            />
                            <SelectField
                                label="Recertification Validity"
                                placeholder="Enter recertification validity"
                                options={validityOptions(
                                    course?.validityMonths,
                                )}
                                className={SELECT_CLASS}
                                field={formik.getFieldProps("validity")}
                                meta={formik.getFieldMeta("validity")}
                                helpers={formik.getFieldHelpers("validity")}
                            />
                        </FormCard>
                        <FormCard title="Required Staff Types">
                            <StaffTypesError query={staffTypes.query} />
                            <CheckboxCardGroupField
                                label="Select one or more staff types."
                                hint={
                                    staffTypes.query.isPending
                                        ? "Loading staff types"
                                        : staffTypes.query.isSuccess &&
                                            staffTypes.options.length === 0
                                          ? "There are no active staff types yet. Add one in Staff Management first."
                                          : undefined
                                }
                                columns={2}
                                options={staffTypes.options}
                                className={CARDS_CLASS}
                                field={formik.getFieldProps("staffTypes")}
                                meta={formik.getFieldMeta("staffTypes")}
                                helpers={formik.getFieldHelpers("staffTypes")}
                            />
                        </FormCard>
                    </div>

                    <FormCard title="Course Content Modules">
                        <Module title="Videos and Reading">
                            <MaterialsField
                                materials={materials}
                                error={errorOf("materials")}
                                addRef={addMaterialRef}
                                onChange={next =>
                                    void formik.setFieldValue("materials", next)
                                }
                                onEdit={setMaterial}
                            />
                        </Module>
                        <Module title="Assessment Module">
                            <div className="grid items-start gap-5 sm:grid-cols-2">
                                <TextField
                                    label="Pass Mark %"
                                    placeholder="Enter pass mark"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    maxLength={3}
                                    suffix="%"
                                    className={GROUP_CLASS}
                                    field={formik.getFieldProps("passMark")}
                                    meta={formik.getFieldMeta("passMark")}
                                />
                                <TextField
                                    label="Attempts Allowed"
                                    placeholder="Enter attempts allowed"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    maxLength={2}
                                    className={INPUT_CLASS}
                                    field={formik.getFieldProps("attempts")}
                                    meta={formik.getFieldMeta("attempts")}
                                />
                            </div>
                            <div
                                role="group"
                                aria-label="Assessment questions"
                                data-invalid={questionsError ? true : undefined}
                                aria-describedby={
                                    questionsError
                                        ? questionsErrorId
                                        : undefined
                                }
                                className="flex flex-col items-end gap-1"
                            >
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    className="px-3 font-semibold"
                                    onClick={() => setQuestionsOpen(true)}
                                >
                                    {questions.length > 0 ? (
                                        <EyeIcon
                                            aria-hidden="true"
                                            className="size-5"
                                        />
                                    ) : (
                                        <PlusIcon
                                            aria-hidden="true"
                                            className="size-5"
                                        />
                                    )}
                                    {questions.length > 0
                                        ? "View assessment questions"
                                        : "Add assessment questions"}
                                </Button>
                                {questionsError && (
                                    <p
                                        id={questionsErrorId}
                                        className="text-danger text-sm"
                                    >
                                        {questionsError}
                                    </p>
                                )}
                            </div>
                        </Module>
                    </FormCard>
                </div>

                {refused && (
                    <Alert title="This course was not saved">{refused}</Alert>
                )}
                <div className="flex flex-wrap justify-end gap-4">
                    {canDraft && formik.dirty ? (
                        <Button
                            variant="secondary"
                            className="h-12 min-w-28 px-2.5 font-semibold"
                            ariaDisabled={isLoading}
                            onClick={() => void onSaveDraft()}
                        >
                            Save as Draft
                        </Button>
                    ) : (
                        <Link
                            href={back}
                            className={cn(
                                buttonVariants({ variant: "secondary" }),
                                "h-12 min-w-28 font-semibold",
                            )}
                        >
                            Cancel
                        </Link>
                    )}
                    <SubmitButton
                        formik={formik}
                        loading={isLoading}
                        className="h-12 min-w-31 px-3 font-semibold"
                    >
                        {!canDraft
                            ? "Save Changes"
                            : course
                              ? "Publish Course"
                              : "Create Course"}
                    </SubmitButton>
                </div>
            </Form>

            <MaterialSheet
                editing={material}
                onClose={() => setMaterial(null)}
                onSave={keepMaterial}
                returnFocusTo={addMaterialRef}
            />
            <QuestionsSheet
                open={questionsOpen}
                onOpenChange={setQuestionsOpen}
                subject={name.trim() || "this course"}
                questions={questions}
                onChange={next => void formik.setFieldValue("questions", next)}
            />
            <ClashDialog {...clashDialog} />
            <QuestionDialog {...questionDialog} />
        </div>
    );
}

/** A failed load of the choices, with a way to try again that keeps the form. */
function StaffTypesError({
    query,
}: {
    query: ReturnType<typeof useStaffTypes>["query"];
}) {
    if (!query.isError) return null;
    return (
        <Alert
            tone="warning"
            title="We could not load the staff types"
            action={
                <Button
                    variant="secondary"
                    size="sm"
                    loading={query.isFetching}
                    onClick={() => void query.refetch()}
                >
                    Try again
                </Button>
            }
        />
    );
}

function FormCard({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex min-w-0 flex-col gap-4 rounded-md border p-5"
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-semibold"
            >
                {title}
            </h2>
            <div className="flex flex-col gap-6">{children}</div>
        </section>
    );
}

/** A bordered part of the content card. */
function Module({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section
            aria-label={title}
            className="border-border flex min-w-0 flex-col gap-5 rounded-md border p-4"
        >
            <h3 className="text-foreground text-base leading-[normal] font-semibold">
                {title}
            </h3>
            {children}
        </section>
    );
}
