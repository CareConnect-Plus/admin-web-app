import type { Activity } from "@/features/clinical/types";
import type { Domain, Input, Schema } from "@/lib/api/types";

/* The Training & LMS types (spec 0030), from the `/tenant/training` wire schemas. */

export type { Activity };

/** A staff type by id and name. */
export type StaffTypeRef = Domain<Schema<"TrainingTypeRef">>;

/** `contentTypes` holds the kinds of its materials, as open words. */
export type CourseRow = Domain<
    Schema<"CourseRow">,
    "description" | "validityMonths",
    { staffTypes: StaffTypeRef[] }
>;
export type CourseStatus = CourseRow["status"];

/** One thing to watch or read. A VIDEO has a link, a TEXT has its words. */
export type Material = Domain<
    Schema<"Material">,
    "id" | "minutes" | "videoUrl" | "body"
>;
export type MaterialType = Material["type"];
/** `correctIndex` counts from 0. */
export type Question = Domain<Schema<"Question">, "id">;

export type CourseDetail = Domain<
    Schema<"CourseDetail">,
    "description" | "validityMonths" | "completionRate",
    {
        status: CourseStatus;
        staffTypes: StaffTypeRef[];
        materials: Material[];
        questions: Question[];
        history: Activity[];
    }
>;
export type CourseSummary = Domain<Schema<"CourseSummary">>;

/** The whole course, every time. No `validityMonths` means it does not expire. */
export type CourseInput = Input<Schema<"CourseInput">>;
export type MaterialInput = Input<Schema<"Material">>;
export type QuestionInput = Input<Schema<"Question">>;

/** One carer's figures, all worked out by the server. */
export type MatrixRow = Domain<
    Schema<"MatrixRow">,
    | "carerId"
    | "carerName"
    | "avatarUrl"
    | "staffTypeName"
    | "compliancePercent"
>;
export type MatrixStatus = MatrixRow["status"];
export type MatrixSummary = Domain<
    Schema<"MatrixSummary">,
    "overallCompliance"
>;

/** One course a carer must take, and where they are with it. */
export type Transcript = Domain<
    Schema<"Transcript">,
    "courseId" | "courseName" | "completedAt" | "expiresOn" | "dueOn"
>;
export type TranscriptStatus = Transcript["status"];

export type MatrixDetail = Domain<
    Schema<"MatrixDetail">,
    never,
    {
        /** The API may leave it out. */
        carer?: MatrixRow | null;
        courses: Transcript[];
        history: Activity[];
    }
>;

export type ReminderChannel = "EMAIL" | "IN_APP";
// The snapshot puts the channel words on the list as well as on its items, so
// the generated type of `channels` is written out here.
export type ReminderInput = Input<
    Schema<"ReminderInput">,
    { channels: ReminderChannel[] }
>;
