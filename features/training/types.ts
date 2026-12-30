/*
 * Training & LMS shapes (spec 0030). No endpoint exists yet, so every shape is
 * ASSUMED: from the Figma, until the contract has one.
 */

export type CourseStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";
export type ContentType = "VIDEO" | "DOCUMENT" | "ASSESSMENT";
export type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE";

export type StaffTypeId =
    "junior-carer" | "senior-carer" | "registered-nurse" | "care-assistant";

export type CourseFile = {
    name: string;
    sizeBytes: number;
    /** A video's length. Null until the server has read the file. */
    minutes: number | null;
};

export type AnswerOption = { id: string; text: string };

export type Question = {
    id: string;
    type: QuestionType;
    prompt: string;
    options: AnswerOption[];
    /** The ids of the right options: one, or several for multiple choice. */
    correct: string[];
};

export type Assessment = {
    title: string;
    attempts: number | null;
    questions: Question[];
};

export type AuditEntry = { title: string; by: string | null; at: string };

/** What the course form saves. A draft may leave any of it out but the name. */
export type CourseInput = {
    name: string;
    description: string;
    validityMonths: number | null;
    staffTypes: StaffTypeId[];
    contentTypes: ContentType[];
    video: CourseFile | null;
    document: CourseFile | null;
    assessment: Assessment | null;
    passMark: number | null;
};

export type Course = CourseInput & {
    id: string;
    status: CourseStatus;
    assignedCarers: number;
    /** A share of 1. Null until a carer has been assigned. */
    completionRate: number | null;
    audit: AuditEntry[];
};

export type TranscriptStatus = "COMPLETED" | "EXPIRING" | "OVERDUE";

export type Transcript = {
    course: string;
    status: TranscriptStatus;
    completedOn: string | null;
    /** When it expires, or for an overdue course when it was due. */
    dueOn: string;
};

export type MatrixCarer = {
    id: string;
    fullName: string;
    email: string;
    staffType: StaffTypeId;
    transcripts: Transcript[];
    audit: AuditEntry[];
};

export type ReminderChannel = "EMAIL" | "PUSH";
