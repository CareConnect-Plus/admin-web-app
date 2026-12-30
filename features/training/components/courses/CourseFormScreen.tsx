"use client";

import * as React from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { EyeIcon, PlusIcon } from "lucide-react";

import { CheckboxCardGroupField } from "@/components/form/checkbox-card-group-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { PageHeader } from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { QuestionsSheet } from "@/features/training/components/courses/QuestionsSheet";
import { UploadField } from "@/features/training/components/courses/UploadField";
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
    useCourseFormController,
} from "@/features/training/hooks/useCourseFormController";
import {
    createCourseStub,
    updateCourseStub,
    useCoursesStub,
} from "@/features/training/stubs/courses";
import {
    CONTENT_TYPE_KEYS,
    CONTENT_TYPES,
    STAFF_TYPE_KEYS,
    STAFF_TYPES,
} from "@/features/training/trainingLabels";
import type { Course, CourseInput } from "@/features/training/types";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/redux/hook";

const VALIDITY_OPTIONS = [6, 12, 24, 36].map(months => ({
    value: String(months),
    label: `${months} months`,
})); // ASSUMED: the Figma shows only 12 months

const STAFF_OPTIONS = STAFF_TYPE_KEYS.map(value => ({
    value,
    label: STAFF_TYPES[value],
}));
const CONTENT_OPTIONS = CONTENT_TYPE_KEYS.map(value => ({
    value,
    label: CONTENT_TYPES[value],
}));

const VIDEO_FORMATS = ["mp4", "mov", "avi"];
const DOCUMENT_FORMATS = ["pdf", "doc", "docx"];

/** Edit Training Course. The Figma draws the button but not the form. */
export function EditCourseScreen({ courseId }: { courseId: string }) {
    const course = useCoursesStub().find(item => item.id === courseId); // STUB: becomes the course detail query
    if (!course) notFound();
    return <CourseFormScreen course={course} />;
}

/**
 * Create Training Course (spec 0030, Figma nodes 4458:39081, 4458:39177,
 * 4458:39303 and 4458:39419), or Edit when `course` is given. UI only.
 */
export function CourseFormScreen({
    course = null,
}: {
    course?: Course | null;
}) {
    const router = useRouter();
    const user = useAppSelector(selectUser);
    const [questionsOpen, setQuestionsOpen] = React.useState(false);
    const back = course ? `${COURSES_PATH}/${course.id}` : COURSES_PATH;
    // A published course is saved as it is; only drafts can stay unfinished.
    const canDraft = !course || course.status === "DRAFT";

    const save = async (input: CourseInput, as: "complete" | "draft") => {
        const by = user?.fullName ?? "Tenant admin";
        const status =
            as === "draft"
                ? "DRAFT"
                : course?.status === "ARCHIVED"
                  ? "ARCHIVED"
                  : "ACTIVE";
        if (course)
            await updateCourseStub(course.id, input, status, by); // STUB: becomes the edit course mutation
        else
            await createCourseStub(
                input,
                as === "draft" ? "DRAFT" : "ACTIVE",
                by,
            ); // STUB: becomes the create course mutation

        if (as === "draft")
            notify.success(
                "Draft saved",
                `Finish ${input.name} whenever you are ready.`,
            );
        else if (canDraft)
            notify.success(
                "Course created successfully",
                `${input.name} is now active for its staff types.`,
            );
        else notify.success("Course updated", `${input.name} is up to date.`);
        router.push(back);
    };

    const { formik, saveDraft, isLoading } = useCourseFormController({
        course,
        onSave: save,
    });
    const { contentTypes, questions, assessmentTitle, name } = formik.values;
    const has = (type: string) => contentTypes.includes(type);
    const questionsError =
        formik.touched.questions && formik.errors.questions
            ? String(formik.errors.questions)
            : undefined;
    const questionsErrorId = React.useId();

    const onSaveDraft = async () => {
        if (await saveDraft()) return;
        document.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    };

    return (
        <div className="flex flex-col gap-8">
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
                        Configure course metadata, upload video/document
                        materials, build assessments, and link required staff
                        types.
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
                                maxLength={COURSE_NAME_MAX}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("name")}
                                meta={formik.getFieldMeta("name")}
                            />
                            <TextareaField
                                label="Course Description"
                                placeholder="Enter course description"
                                rows={1}
                                maxLength={COURSE_DESCRIPTION_MAX}
                                className={`${TEXTAREA_CLASS} **:data-[slot=textarea]:field-sizing-content **:data-[slot=textarea]:min-h-12 **:data-[slot=textarea]:py-3 **:data-[slot=textarea]:leading-[normal]`}
                                field={formik.getFieldProps("description")}
                                meta={formik.getFieldMeta("description")}
                            />
                            <SelectField
                                label="Recertification Validity"
                                placeholder="Enter recertification validity"
                                options={VALIDITY_OPTIONS}
                                className={SELECT_CLASS}
                                field={formik.getFieldProps("validity")}
                                meta={formik.getFieldMeta("validity")}
                                helpers={formik.getFieldHelpers("validity")}
                            />
                        </FormCard>
                        <FormCard title="Required Staff Types">
                            <CheckboxCardGroupField
                                label="Select one or more staff types."
                                columns={2}
                                options={STAFF_OPTIONS}
                                className={CARDS_CLASS}
                                field={formik.getFieldProps("staffTypes")}
                                meta={formik.getFieldMeta("staffTypes")}
                                helpers={formik.getFieldHelpers("staffTypes")}
                            />
                        </FormCard>
                    </div>

                    <FormCard title="Course Content Modules">
                        <CheckboxCardGroupField
                            label="Course Content Type"
                            columns={3}
                            options={CONTENT_OPTIONS}
                            className={CARDS_CLASS}
                            field={formik.getFieldProps("contentTypes")}
                            meta={formik.getFieldMeta("contentTypes")}
                            helpers={formik.getFieldHelpers("contentTypes")}
                        />
                        {has("VIDEO") && (
                            <Module
                                title="Video Module"
                                fixedName="Core Training Video Module"
                            >
                                <UploadField
                                    label="Upload Course Content"
                                    formats={VIDEO_FORMATS}
                                    maxMegabytes={500}
                                    video
                                    field={formik.getFieldProps("video")}
                                    meta={formik.getFieldMeta("video")}
                                    helpers={formik.getFieldHelpers("video")}
                                />
                            </Module>
                        )}
                        {has("DOCUMENT") && (
                            <Module
                                title="Document Module"
                                fixedName="Core Training Document Module"
                            >
                                <UploadField
                                    label="Upload Course Content"
                                    formats={DOCUMENT_FORMATS}
                                    maxMegabytes={100}
                                    field={formik.getFieldProps("document")}
                                    meta={formik.getFieldMeta("document")}
                                    helpers={formik.getFieldHelpers("document")}
                                />
                            </Module>
                        )}
                        {has("ASSESSMENT") && (
                            <Module title="Assessment Module">
                                <TextField
                                    label="Assessment Title"
                                    placeholder="Enter assessment title"
                                    autoComplete="off"
                                    maxLength={COURSE_NAME_MAX}
                                    className={INPUT_CLASS}
                                    field={formik.getFieldProps(
                                        "assessmentTitle",
                                    )}
                                    meta={formik.getFieldMeta(
                                        "assessmentTitle",
                                    )}
                                />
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
                                    data-invalid={
                                        questionsError ? true : undefined
                                    }
                                    aria-describedby={
                                        questionsError
                                            ? questionsErrorId
                                            : undefined
                                    }
                                    className="flex flex-col items-end gap-1"
                                >
                                    <Button
                                        type="button"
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
                        )}
                    </FormCard>
                </div>

                <div className="flex flex-wrap justify-end gap-4">
                    {canDraft && formik.dirty ? (
                        <Button
                            type="button"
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
                        {canDraft
                            ? course
                                ? "Publish Course"
                                : "Create Course"
                            : "Save Changes"}
                    </SubmitButton>
                </div>
            </Form>

            <QuestionsSheet
                open={questionsOpen}
                onOpenChange={setQuestionsOpen}
                subject={assessmentTitle.trim() || name.trim() || "this course"}
                questions={questions}
                onChange={next => void formik.setFieldValue("questions", next)}
            />
        </div>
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

/** One content type's box. `fixedName` is the module name nobody can change. */
function Module({
    title,
    fixedName,
    children,
}: {
    title: string;
    fixedName?: string;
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
            {fixedName && (
                <Input
                    aria-label={`${title} name`}
                    value={fixedName}
                    readOnly
                    disabled
                    className="disabled:bg-pressed disabled:text-subtle-foreground h-11 rounded-sm px-3"
                />
            )}
            {children}
        </section>
    );
}
