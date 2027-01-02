import type {
    CourseDetail,
    MatrixDetail,
    MatrixRow,
    Question,
    StaffTypeRef,
    Transcript,
    TranscriptStatus,
} from "@/features/training/types";
import { mockActivity, mockDay } from "@/mocks/fixtures/clinical";
import { MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { MOCK_CARERS } from "@/mocks/fixtures/patients";

/*
 * STUB: made up courses and training records for the mock API (spec 0030).
 * Names and counts follow the Figma (nodes 4458:38904 and 4458:37923). Days
 * count from when the store is seeded.
 */

export type MockTraining = {
    /** Newest first. */
    courses: CourseDetail[];
    /** Every carer's record. The figures are worked out when answering. */
    carers: MatrixDetail[];
};

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const mockCourseId = (n: number) => uuid(9, n);
const AUTHOR = "Gbemi Olatunde";
const [SENIOR, JUNIOR, NURSE, SPECIALIST]: StaffTypeRef[] =
    MOCK_STAFF_TYPES.map(({ id, name }) => ({ id, name }));
const EVERYONE = [SENIOR, JUNIOR, NURSE, SPECIALIST];

const at = (days: number) => `${mockDay(days)}T09:00:00.000Z`;

// prettier-ignore
const QUESTIONS: Omit<Question, "id">[] = [
    { prompt: "What should a carer do before attempting to move or lift a load?", correctIndex: 1, options: ["Lift the load immediately.", "Assess the task and plan how to move it safely.", "Ask another carer to lift it without assessing the task.", "Move the load as quickly as possible."] },
    { prompt: "How should you position your feet when lifting?", correctIndex: 0, options: ["Apart, with one slightly forward.", "Close together.", "Crossed over.", "On tiptoe."] },
    { prompt: "When must a hoist sling be checked?", correctIndex: 1, options: ["Once a year.", "Before every use.", "Only when it looks worn.", "After every use."] },
    { prompt: "What should you do with faulty equipment?", correctIndex: 1, options: ["Use it carefully.", "Take it out of use and report it.", "Repair it yourself."] },
];

const READING =
    "Plan the move before you start.\n\nExplain it to the person and get their consent. Keep the load close to your body, and never twist while you lift.";

type Seed = Pick<CourseDetail, "name" | "description"> & Partial<CourseDetail>;

function course(n: number, { materials, ...row }: Seed): CourseDetail {
    const draft = row.status === "DRAFT";
    const held = materials ?? [
        {
            id: uuid(9, n * 100 + 1),
            title: `${row.name} video`,
            type: "VIDEO" as const,
            minutes: 12,
            videoUrl: `https://videos.example.com/course-${n}`,
            body: null,
        },
        {
            id: uuid(9, n * 100 + 2),
            title: `${row.name} guide`,
            type: "TEXT" as const,
            minutes: null,
            videoUrl: null,
            body: READING,
        },
    ];
    return {
        id: mockCourseId(n),
        status: "ACTIVE",
        validityMonths: 12,
        staffTypes: EVERYONE,
        contentTypes: [...new Set(held.map(({ type }) => type))],
        materials: held,
        questions: QUESTIONS.map((question, i) => ({
            ...question,
            id: uuid(9, n * 100 + 50 + i),
        })),
        passMark: 80,
        maxAttempts: 3,
        assignedCarers: draft ? 0 : 10,
        completedCarers: draft ? 0 : 8,
        completionRate: draft ? null : 80,
        createdAt: at(-20 - n),
        history: [
            ...(draft ? [] : [mockActivity("PUBLISHED", AUTHOR, at(-19 - n))]),
            mockActivity("CREATED", AUTHOR, at(-20 - n)),
        ],
        ...row,
    };
}

// prettier-ignore
const seedCourses = (): CourseDetail[] => [
    course(1, { name: "Manual Handling", description: "Safe moving, lifting, hoist operation, and ergonomic care practices for vulnerable adults.", staffTypes: [SENIOR, NURSE], passMark: 85, assignedCarers: 14, completedCarers: 12, completionRate: 85.7 }),
    course(2, { name: "Safeguarding Adults", description: "Recognizing signs of abuse, neglect, whistleblowing duties, and statutory escalation pathways." }),
    course(3, { name: "Fire Safety", description: "Fire prevention, evacuation procedures, extinguisher types, and emergency warden duties." }),
    course(4, { name: "Basic Life Support", description: "Adult CPR protocols, AED defibrillator usage, choking response, and recovery position.", status: "DRAFT", staffTypes: [SENIOR, NURSE], passMark: 90 }),
    course(5, { name: "End of Life & Palliative Care", description: "Compassionate symptom management, advance care planning, and family bereavement support.", status: "ARCHIVED", passMark: 85 }),
    course(6, { name: "Infection Control", description: "Hand hygiene, protective equipment, waste handling, and outbreak response in the home.", validityMonths: null }),
    course(7, { name: "Medication Mgmt", description: "Safe administration, recording, storage, and error reporting for prescribed medication.", staffTypes: [SENIOR, NURSE, SPECIALIST], passMark: 90 }),
    course(8, { name: "Food Hygiene", description: "Safe food storage, preparation, allergens, and supporting people with special diets.", staffTypes: [JUNIOR], validityMonths: 24 }),
];

const COURSE_NUMBERS = { Manual: 1, Safeguarding: 2, Fire: 3, Infection: 6 };
type Short = keyof typeof COURSE_NUMBERS;
const NAMES: Record<Short, string> = {
    Manual: "Manual Handling",
    Safeguarding: "Safeguarding Adults",
    Fire: "Fire Safety",
    Infection: "Infection Control",
};

/** What a record of each status holds. */
const DAYS: Record<
    TranscriptStatus,
    Pick<Transcript, "completedAt" | "expiresOn" | "dueOn">
> = {
    COMPLETED: { completedAt: at(-90), expiresOn: mockDay(275), dueOn: null },
    EXPIRING: { completedAt: at(-350), expiresOn: mockDay(15), dueOn: null },
    EXPIRED: { completedAt: at(-370), expiresOn: mockDay(-5), dueOn: null },
    OVERDUE: { completedAt: null, expiresOn: null, dueOn: mockDay(-30) },
    IN_PROGRESS: { completedAt: null, expiresOn: null, dueOn: mockDay(12) },
    NOT_STARTED: { completedAt: null, expiresOn: null, dueOn: mockDay(25) },
};

/** A carer who finished every course but the ones named. */
function carer(
    n: number,
    { id, name }: { id: string; name: string },
    staffType: StaffTypeRef,
    other: Partial<Record<Short, TranscriptStatus>> = {},
): MatrixDetail {
    return {
        carer: {
            carerId: id,
            carerName: name,
            avatarUrl: null,
            staffTypeName: staffType.name,
            ...mockFigures([]),
        },
        courses: (Object.keys(COURSE_NUMBERS) as Short[]).map(short => {
            const status = other[short] ?? "COMPLETED";
            return {
                courseId: mockCourseId(COURSE_NUMBERS[short]),
                courseName: NAMES[short],
                status,
                ...DAYS[status],
            };
        }),
        history: [mockActivity("COURSE_COMPLETED", name, at(-90 + n))],
    };
}

/** STUB: a carer's figures from their courses, as the server works them out. */
export function mockFigures(
    courses: readonly Transcript[],
): Pick<
    MatrixRow,
    | "required"
    | "completed"
    | "overdue"
    | "expiring"
    | "compliancePercent"
    | "status"
> {
    const count = (...statuses: TranscriptStatus[]) =>
        courses.filter(({ status }) => statuses.includes(status)).length;
    const required = courses.length;
    const completed = count("COMPLETED", "EXPIRING");
    const overdue = count("OVERDUE", "EXPIRED");
    const expiring = count("EXPIRING");
    return {
        required,
        completed,
        overdue,
        expiring,
        compliancePercent: required
            ? Math.round((completed / required) * 1000) / 10
            : null,
        status: overdue
            ? "OVERDUE"
            : expiring
              ? "EXPIRING"
              : completed === required
                ? "COMPLIANT"
                : "IN_PROGRESS",
    };
}

const person = (n: number, name: string) => ({ id: uuid(6, 500 + n), name });

const seedCarers = (): MatrixDetail[] => [
    carer(1, MOCK_CARERS[2], SENIOR),
    carer(2, MOCK_CARERS[0], JUNIOR, { Manual: "OVERDUE", Fire: "OVERDUE" }),
    carer(3, person(3, "Mary Adekunle"), SPECIALIST, {
        Manual: "EXPIRED",
        Safeguarding: "IN_PROGRESS",
        Fire: "EXPIRING",
        Infection: "NOT_STARTED",
    }),
    carer(4, MOCK_CARERS[3], SENIOR),
    carer(5, MOCK_CARERS[1], NURSE),
    carer(6, person(6, "Nneka Obiora"), JUNIOR, { Safeguarding: "OVERDUE" }),
    carer(7, person(7, "Chidi Okonkwo"), SENIOR, { Infection: "EXPIRING" }),
    carer(8, person(8, "Daniel Obi"), NURSE, { Fire: "IN_PROGRESS" }),
    // Nothing is required of this one yet.
    { ...carer(9, person(9, "Ola Rotimi"), NURSE), courses: [] },
];

export const seedTraining = (): MockTraining => ({
    courses: seedCourses(),
    carers: seedCarers(),
});
