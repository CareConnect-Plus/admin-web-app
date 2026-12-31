"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    ContentType,
    Course,
    CourseFile,
    CourseInput,
    Question,
    StaffTypeId,
} from "@/features/training/types";

export const COURSE_NAME_MAX = 100; // ASSUMED: no contract yet
export const COURSE_DESCRIPTION_MAX = 500; // ASSUMED: no contract yet
const ATTEMPTS_MAX = 10; // ASSUMED: no contract yet

/** A chosen file and how far its upload has got. */
export type Upload = CourseFile & {
    status: "uploading" | "done" | "failed";
    /** 0 to 100. */
    progress: number;
};

export type CourseFormValues = {
    name: string;
    description: string;
    validity: string | null;
    staffTypes: string[];
    contentTypes: string[];
    video: Upload | null;
    document: Upload | null;
    assessmentTitle: string;
    passMark: string;
    attempts: string;
    questions: Question[];
};

const uses = (context: Yup.TestContext, type: ContentType) =>
    (context.parent as CourseFormValues).contentTypes.includes(type);

/** Why an upload cannot be saved yet, or null when it is finished. */
export function uploadProblem(
    upload: Upload | null | undefined,
    missing: string,
) {
    if (!upload) return missing;
    if (upload.status === "uploading") return "Wait for the upload to finish";
    if (upload.status === "failed")
        return "The upload failed. Try again or remove the file";
    return null;
}

/** A file is needed, and finished, only when its content type is chosen. */
const upload = (type: ContentType, missing: string) =>
    Yup.mixed<Upload>()
        .nullable()
        .test("upload", missing, (value, context) => {
            const problem = uses(context, type)
                ? uploadProblem(value, missing)
                : null;
            return !problem || context.createError({ message: problem });
        });

/** Text needed only when the course has an assessment. */
const forAssessment = (message: string) =>
    Yup.string().test(
        "needed",
        message,
        (value, context) =>
            !uses(context, "ASSESSMENT") || Boolean(value?.trim()),
    );

const whole = (max: number, message: string) =>
    [
        "range",
        message,
        (value: string | undefined, context: Yup.TestContext) =>
            !uses(context, "ASSESSMENT") ||
            !value?.trim() ||
            (/^\d+$/.test(value.trim()) &&
                Number(value) >= 1 &&
                Number(value) <= max),
    ] as const;

const schema = Yup.object({
    name: Yup.string().trim().required("Enter the course name"),
    description: Yup.string().trim().required("Enter a course description"),
    validity: Yup.string()
        .nullable()
        .required("Choose how long the certificate lasts"),
    staffTypes: Yup.array().min(1, "Choose at least one staff type"),
    contentTypes: Yup.array().min(1, "Choose at least one content type"),
    video: upload("VIDEO", "Upload the course video"),
    document: upload("DOCUMENT", "Upload the course document"),
    assessmentTitle: forAssessment("Enter the assessment title"),
    passMark: forAssessment("Enter the pass mark").test(
        ...whole(100, "Enter a whole number from 1 to 100"),
    ),
    attempts: forAssessment("Enter the attempts allowed").test(
        ...whole(
            ATTEMPTS_MAX,
            `Enter a whole number from 1 to ${ATTEMPTS_MAX}`,
        ),
    ),
    questions: Yup.mixed<Question[]>().test(
        "questions",
        "Add at least one question",
        (value, context) =>
            !uses(context, "ASSESSMENT") || (value?.length ?? 0) > 0,
    ),
});

const uploaded = (file: CourseFile | null | undefined): Upload | null =>
    file ? { ...file, status: "done", progress: 100 } : null;

const fileOf = (value: Upload | null): CourseFile | null =>
    value?.status === "done"
        ? {
              name: value.name,
              sizeBytes: value.sizeBytes,
              minutes: value.minutes,
          }
        : null;

const numberOf = (value: string) => {
    const number = Number(value.trim());
    return value.trim() && Number.isInteger(number) && number > 0
        ? number
        : null;
};

function toInput(values: CourseFormValues): CourseInput {
    const has = (type: ContentType) => values.contentTypes.includes(type);
    return {
        name: values.name.trim(),
        description: values.description.trim(),
        validityMonths: values.validity ? Number(values.validity) : null,
        staffTypes: values.staffTypes as StaffTypeId[],
        contentTypes: values.contentTypes as ContentType[],
        video: has("VIDEO") ? fileOf(values.video) : null,
        document: has("DOCUMENT") ? fileOf(values.document) : null,
        assessment: has("ASSESSMENT")
            ? {
                  title: values.assessmentTitle.trim(),
                  attempts: numberOf(values.attempts),
                  questions: values.questions,
              }
            : null,
        passMark: has("ASSESSMENT") ? numberOf(values.passMark) : null,
    };
}

/**
 * Create Training Course, or Edit when `course` is given. `onSave` runs the
 * (stubbed) request. `saveDraft` skips every check but the name.
 */
export function useCourseFormController({
    course,
    onSave,
}: {
    course: Course | null;
    onSave: (input: CourseInput, as: "complete" | "draft") => Promise<void>;
}) {
    const formik = useFormik<CourseFormValues>({
        initialValues: {
            name: course?.name ?? "",
            description: course?.description ?? "",
            validity: course?.validityMonths?.toString() ?? null,
            staffTypes: course?.staffTypes ?? [],
            contentTypes: course?.contentTypes ?? [],
            video: uploaded(course?.video),
            document: uploaded(course?.document),
            assessmentTitle: course?.assessment?.title ?? "",
            passMark: course?.passMark?.toString() ?? "",
            attempts: course?.assessment?.attempts?.toString() ?? "",
            questions: course?.assessment?.questions ?? [],
        },
        validationSchema: schema,
        onSubmit: values => onSave(toInput(values), "complete"),
    });

    /** Resolves to false when the draft still needs a name. */
    const saveDraft = async () => {
        if (formik.isSubmitting) return true;
        if (!formik.values.name.trim()) {
            await formik.setFieldTouched("name", true);
            return false;
        }
        formik.setSubmitting(true);
        await onSave(toInput(formik.values), "draft");
        formik.setSubmitting(false);
        return true;
    };

    return { formik, saveDraft, isLoading: formik.isSubmitting };
}
