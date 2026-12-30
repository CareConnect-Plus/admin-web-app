import type { BadgeTone } from "@/components/ui/badge";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    ContentType,
    Course,
    CourseStatus,
    MatrixCarer,
    QuestionType,
    StaffTypeId,
    TranscriptStatus,
} from "@/features/training/types";

export const COURSE_STATUS: Record<CourseStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    DRAFT: { label: "Draft", tone: "warning" }, // the Figma's amber: it still needs publishing
    ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const TRANSCRIPT_STATUS: Record<TranscriptStatus, StatusStyle> = {
    COMPLETED: { label: "Completed", tone: "success" },
    EXPIRING: { label: "Expiring", tone: "warning" },
    OVERDUE: { label: "Overdue", tone: "danger" },
};

export const CONTENT_TYPES: Record<ContentType, string> = {
    VIDEO: "Video",
    DOCUMENT: "Document",
    ASSESSMENT: "Assessment",
};
export const CONTENT_TYPE_KEYS = Object.keys(CONTENT_TYPES) as ContentType[];

export const STAFF_TYPES: Record<StaffTypeId, string> = {
    "junior-carer": "Junior Carer",
    "senior-carer": "Senior Carer",
    "registered-nurse": "Registered Nurse",
    "care-assistant": "Care Assistant",
};
export const STAFF_TYPE_KEYS = Object.keys(STAFF_TYPES) as StaffTypeId[];

export const QUESTION_TYPES: Record<QuestionType, string> = {
    SINGLE_CHOICE: "Single Choice",
    MULTIPLE_CHOICE: "Multiple Choice", // ASSUMED: the Figma names only Single Choice
};

/** "A" for the first option, "B" for the second. */
export const optionLetter = (index: number) => String.fromCharCode(65 + index);

/** The chips for a course's staff types: one chip when it covers everyone. */
export const staffTypeLabels = (ids: readonly StaffTypeId[]) =>
    ids.length === STAFF_TYPE_KEYS.length
        ? ["All staff types"]
        : ids.map(id => STAFF_TYPES[id]);

/** "145 MB", "2.4 MB", "820 KB". */
export function formatFileSize(bytes: number) {
    if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
    const megabytes = bytes / 1_000_000;
    return `${Number(megabytes.toFixed(1))} MB`;
}

/** What a draft still needs before it can be published, in words. */
export function missingFrom(course: Course): string[] {
    const uses = (type: ContentType) => course.contentTypes.includes(type);
    const missing: string[] = [];
    if (!course.description) missing.push("a description");
    if (course.validityMonths === null)
        missing.push("a recertification validity");
    if (course.staffTypes.length === 0) missing.push("a staff type");
    if (course.contentTypes.length === 0) missing.push("course content");
    if (uses("VIDEO") && !course.video) missing.push("the video");
    if (uses("DOCUMENT") && !course.document) missing.push("the document");
    if (
        uses("ASSESSMENT") &&
        (!course.assessment?.title ||
            !course.assessment.attempts ||
            course.assessment.questions.length === 0 ||
            course.passMark === null)
    )
        missing.push("the full assessment");
    return missing;
}

/** A carer's counts, all from their transcripts. */
export function complianceOf(carer: MatrixCarer) {
    const count = (status: TranscriptStatus) =>
        carer.transcripts.filter(t => t.status === status).length;
    const required = carer.transcripts.length;
    const completed = count("COMPLETED");
    return {
        required,
        completed,
        overdue: count("OVERDUE"),
        expiring: count("EXPIRING"),
        rate: required === 0 ? 0 : completed / required,
    };
}

/** "1 Expiring" and "1 Overdue", or "Fully compliant" when neither applies. */
export function complianceBadges(
    carer: MatrixCarer,
): { label: string; tone: BadgeTone }[] {
    const { overdue, expiring } = complianceOf(carer);
    if (overdue + expiring === 0)
        return [{ label: "Fully compliant", tone: "success" }];
    return [
        ...(expiring > 0
            ? [{ label: `${expiring} Expiring`, tone: "warning" as const }]
            : []),
        ...(overdue > 0
            ? [{ label: `${overdue} Overdue`, tone: "danger" as const }]
            : []),
    ];
}
