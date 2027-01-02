import { HttpResponse } from "msw/http";

import type {
    CourseDetail,
    CourseInput,
    CourseRow,
    CourseSummary,
    MatrixDetail,
    MatrixRow,
    MatrixSummary,
    ReminderInput,
} from "@/features/training/types";
import type { Page } from "@/lib/api/types";
import { mockActivity, mockDay } from "@/mocks/fixtures/clinical";
import { mockFigures } from "@/mocks/fixtures/training";
import { apiError, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import {
    fits,
    found,
    invalid,
    notFound,
    pageOf,
    tenantGroup,
} from "@/mocks/tenantGroup";

/*
 * The mock `training` group (spec 0030): courses and the compliance matrix,
 * backed by the mock store. Every line here fakes a backend rule (`STUB:`).
 * Codes the API docs do not name are marked `ASSUMED:`, and so is all message
 * text.
 */

const on = tenantGroup("/api/v1/admin/tenant/training", "TRAINING_LMS");
const training = () => getMockStore().training;
const findCourse = (id: string) =>
    training().courses.find(course => course.id === id);
const typeName = (id: string) =>
    getMockStore().staff.types.find(({ type }) => type.id === id)?.type.name;

// --- Courses ---

const toRow = (course: CourseDetail): CourseRow => ({
    id: course.id,
    name: course.name,
    description: course.description,
    contentTypes: course.contentTypes,
    staffTypes: course.staffTypes,
    passMark: course.passMark,
    status: course.status,
    validityMonths: course.validityMonths,
    createdAt: course.createdAt,
});

/** Why a course cannot be active yet, or null. */
function unfinished({ materials, questions }: CourseDetail) {
    if (materials.length === 0)
        return apiError(400, "MATERIAL_REQUIRED", "Add a material first."); // ASSUMED: status
    if (questions.length === 0)
        return apiError(400, "QUESTION_REQUIRED", "Add a question first."); // ASSUMED: status
    return null;
}

/** The saved course with what was sent in place of its content. */
function withInput(course: CourseDetail, input: Partial<CourseInput>) {
    const materials = (input.materials ?? []).map(material => ({
        title: material.title,
        type: material.type,
        id: material.id ?? crypto.randomUUID(),
        minutes: material.minutes ?? null,
        videoUrl: material.videoUrl ?? null,
        body: material.body ?? null,
    }));
    return {
        ...course,
        name: input.name?.trim() ?? "",
        description: input.description || null,
        validityMonths: input.validityMonths ?? null,
        staffTypes: (input.staffTypeIds ?? []).map(id => ({
            id,
            name:
                typeName(id) ??
                course.staffTypes.find(type => type.id === id)?.name ??
                "Unknown",
        })),
        materials,
        contentTypes: [...new Set(materials.map(({ type }) => type))],
        questions: (input.questions ?? []).map(question => ({
            ...question,
            id: question.id ?? crypto.randomUUID(),
        })),
        passMark: input.passMark ?? 80,
        maxAttempts: input.maxAttempts ?? 3,
    };
}

/** Makes a course active and assigns it to the carers of its staff types. */
function publish(course: CourseDetail, by: string) {
    course.status = "ACTIVE";
    course.history.unshift(mockActivity("PUBLISHED", by));
    const names = course.staffTypes.map(({ name }) => name);
    const assigned = training().carers.filter(({ carer }) =>
        names.includes(carer?.staffTypeName ?? ""),
    );
    for (const { courses } of assigned)
        if (!courses.some(({ courseId }) => courseId === course.id))
            courses.push({
                courseId: course.id,
                courseName: course.name,
                status: "NOT_STARTED",
                completedAt: null,
                expiresOn: null,
                dueOn: mockDay(30),
            });
    course.assignedCarers = assigned.length;
}

const courseHandlers = [
    on("get", "/courses", ({ query }): Page<CourseRow> =>
        pageOf(
            query,
            training()
                .courses.filter(
                    course =>
                        fits(query, "status", course.status) &&
                        (!query.get("staffTypeId") ||
                            course.staffTypes.some(
                                ({ id }) => id === query.get("staffTypeId"),
                            )) &&
                        found(query, course.name, course.description),
                )
                .map(toRow),
        ),
    ),
    // Before `/:id`, which would also match it.
    on("get", "/courses/summary", (): CourseSummary => {
        const { courses } = training();
        const count = (status: CourseRow["status"]) =>
            courses.filter(course => course.status === status).length;
        return {
            total: courses.length,
            activeInMatrix: courses.filter(
                ({ status, staffTypes }) =>
                    status === "ACTIVE" && staffTypes.length > 0,
            ).length,
            draft: count("DRAFT"),
            archived: count("ARCHIVED"),
        };
    }),
    on("get", "/courses/:id", ({ id }) => findCourse(id) ?? notFound()),
    on("post", "/courses", async ({ request, caller }) => {
        const input = await readJson<CourseInput>(request);
        if (!input.name?.trim()) return invalid("Enter a name.");
        const course: CourseDetail = withInput(
            {
                id: crypto.randomUUID(),
                name: "",
                description: null,
                contentTypes: [],
                staffTypes: [],
                passMark: 80,
                maxAttempts: 3,
                status: "DRAFT",
                validityMonths: null,
                createdAt: new Date().toISOString(),
                assignedCarers: 0,
                completedCarers: 0,
                completionRate: null,
                materials: [],
                questions: [],
                history: [mockActivity("CREATED", caller.fullName)],
            },
            input,
        );
        const problem = input.publish ? unfinished(course) : null;
        if (problem) return problem;
        if (input.publish) publish(course, caller.fullName);
        training().courses.unshift(course);
        return HttpResponse.json(course, { status: 201 });
    }),
    on("put", "/courses/:id", async ({ request, id, caller }) => {
        const saved = findCourse(id);
        if (!saved) return notFound();
        const input = await readJson<CourseInput>(request);
        if (!input.name?.trim()) return invalid("Enter a name.");
        const next = withInput(saved, input);
        const problem = input.publish ? unfinished(next) : null;
        if (problem) return problem;
        next.history.unshift(mockActivity("UPDATED", caller.fullName));
        Object.assign(saved, next);
        if (input.publish && saved.status === "DRAFT")
            publish(saved, caller.fullName);
        return saved;
    }),
    on("post", "/courses/:id/publish", ({ id, caller }) => {
        const course = findCourse(id);
        if (!course) return notFound();
        if (course.status !== "DRAFT")
            return apiError(409, "NOT_A_DRAFT", "This is not a draft."); // ASSUMED: code
        const problem = unfinished(course);
        if (problem) return problem;
        publish(course, caller.fullName);
        return course;
    }),
    on("post", "/courses/:id/archive", ({ id, caller }) => {
        const course = findCourse(id);
        if (!course) return notFound();
        if (course.status !== "ACTIVE")
            return apiError(409, "NOT_ACTIVE", "This course is not active."); // ASSUMED: code
        course.status = "ARCHIVED";
        course.history.unshift(mockActivity("ARCHIVED", caller.fullName));
        for (const record of training().carers)
            record.courses = record.courses.filter(
                ({ courseId }) => courseId !== id,
            );
        return course;
    }),
];

// --- Matrix ---

const withFigures = (record: MatrixDetail): MatrixDetail => ({
    ...record,
    carer: record.carer && { ...record.carer, ...mockFigures(record.courses) },
});
const findCarer = (id: string) =>
    training().carers.find(({ carer }) => carer?.carerId === id);
const matrixRows = (query: URLSearchParams): MatrixRow[] =>
    training()
        .carers.map(record => withFigures(record).carer)
        .filter(row => row != null)
        .filter(
            row =>
                fits(query, "status", row.status) &&
                (!query.get("staffTypeId") ||
                    row.staffTypeName ===
                        typeName(query.get("staffTypeId")!)) &&
                found(query, row.carerName),
        );

const cell = (value: string | number | null) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;

const matrixHandlers = [
    on("get", "/matrix", ({ query }): Page<MatrixRow> =>
        pageOf(query, matrixRows(query)),
    ),
    // Before `/:id`, which would also match them.
    on("get", "/matrix/summary", (): MatrixSummary => {
        const rows = matrixRows(new URLSearchParams());
        const sum = (key: "required" | "completed" | "overdue" | "expiring") =>
            rows.reduce((total, row) => total + row[key], 0);
        return {
            overallCompliance: sum("required")
                ? Math.round((sum("completed") / sum("required")) * 1000) / 10
                : null,
            overdue: sum("overdue"),
            expiringSoon: sum("expiring"),
            requiredCourses: training().courses.filter(
                ({ status }) => status === "ACTIVE",
            ).length,
        };
    }),
    on("get", "/matrix/export", ({ query }) => {
        const lines = [
            ["Carer", "Staff type", "Required", "Completed", "Status"],
            ...matrixRows(query).map(row => [
                row.carerName,
                row.staffTypeName,
                row.required,
                row.completed,
                row.status,
            ]),
        ];
        return new HttpResponse(
            lines.map(line => line.map(cell).join(",")).join("\r\n"),
            { headers: { "Content-Type": "text/csv" } },
        );
    }),
    on("get", "/matrix/:id", ({ id }) => {
        const record = findCarer(id);
        return record ? withFigures(record) : notFound();
    }),
    on("post", "/matrix/:id/reminder", async ({ request, id, caller }) => {
        const record = findCarer(id);
        if (!record) return notFound();
        const input = await readJson<ReminderInput>(request);
        if (!input.channels?.length || !input.message?.trim())
            return invalid("Choose a channel and enter a message.");
        record.history.unshift(
            mockActivity(
                "REMINDER_SENT",
                caller.fullName,
                undefined,
                input.message,
            ),
        );
        return withFigures(record);
    }),
    on(
        "post",
        "/matrix/:id/courses/:courseId/renew",
        ({ request, id, caller }) => {
            const record = findCarer(id);
            const courseId = new URL(request.url).pathname.split("/").at(-2);
            const course = record?.courses.find(
                row => row.courseId === courseId,
            );
            if (!record || !course) return notFound();
            if (course.status !== "EXPIRING" && course.status !== "EXPIRED")
                return apiError(
                    409,
                    "NOT_EXPIRING",
                    "This course is not expiring.",
                );
            Object.assign(course, {
                status: "NOT_STARTED",
                completedAt: null,
                expiresOn: null,
                dueOn: mockDay(30),
            });
            record.history.unshift(
                mockActivity(
                    "RENEWAL_STARTED",
                    caller.fullName,
                    undefined,
                    course.courseName,
                ),
            );
            return withFigures(record);
        },
    ),
];

export const trainingHandlers = [...courseHandlers, ...matrixHandlers];
