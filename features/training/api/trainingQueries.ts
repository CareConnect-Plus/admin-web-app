import {
    keepPreviousData,
    mutationOptions,
    queryOptions,
    type QueryClient,
} from "@tanstack/react-query";

import {
    trainingApi,
    type CourseListParams,
    type MatrixFilters,
    type MatrixListParams,
} from "@/features/training/api/trainingApi";
import type {
    CourseDetail,
    CourseInput,
    MatrixDetail,
    ReminderInput,
} from "@/features/training/types";

type Section = "courses" | "matrix";

/** Query keys for Training & LMS, rooted at `["training"]`. */
export const trainingKeys = {
    all: ["training"] as const,
    section: (section: Section) => [...trainingKeys.all, section] as const,
    /** A section's list and figures, asked for again after every save. */
    overview: (section: Section) =>
        [...trainingKeys.section(section), "overview"] as const,
    record: (section: Section, id: string) =>
        [...trainingKeys.section(section), "record", id] as const,
};

/** Never fresh: carers finish courses all day, so a page always asks again. */
const LIVE = { staleTime: 0 } as const;

export const trainingQueries = {
    /** Both lists keep the previous page on screen while the next one loads. */
    courses: (params: CourseListParams) =>
        queryOptions({
            queryKey: [
                ...trainingKeys.overview("courses"),
                "list",
                params,
            ] as const,
            queryFn: ({ signal }) => trainingApi.courses(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    courseSummary: () =>
        queryOptions({
            queryKey: [...trainingKeys.overview("courses"), "summary"] as const,
            queryFn: ({ signal }) => trainingApi.courseSummary(signal),
            ...LIVE,
        }),
    course: (id: string) =>
        queryOptions({
            queryKey: trainingKeys.record("courses", id),
            queryFn: ({ signal }) => trainingApi.course(id, signal),
            ...LIVE,
        }),
    matrix: (params: MatrixListParams) =>
        queryOptions({
            queryKey: [
                ...trainingKeys.overview("matrix"),
                "list",
                params,
            ] as const,
            queryFn: ({ signal }) => trainingApi.matrix(params, signal),
            placeholderData: keepPreviousData,
            ...LIVE,
        }),
    matrixSummary: () =>
        queryOptions({
            queryKey: [...trainingKeys.overview("matrix"), "summary"] as const,
            queryFn: ({ signal }) => trainingApi.matrixSummary(signal),
            ...LIVE,
        }),
    carer: (id: string) =>
        queryOptions({
            queryKey: trainingKeys.record("matrix", id),
            queryFn: ({ signal }) => trainingApi.carer(id, signal),
            ...LIVE,
        }),
};

/** Puts a record on screen at once, dropping any older read on its way. */
async function put(
    queryClient: QueryClient,
    section: Section,
    id: string,
    record: CourseDetail | MatrixDetail,
) {
    const queryKey = trainingKeys.record(section, id);
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, record);
}

/**
 * Shows a course we saved or just read, and asks for the lists and figures
 * again. A course also decides what the matrix holds, so all of that reloads.
 */
export async function showCourse(queryClient: QueryClient, now: CourseDetail) {
    await put(queryClient, "courses", now.id, now);
    void queryClient.invalidateQueries({
        queryKey: trainingKeys.overview("courses"),
    });
    askAgain(queryClient, "matrix");
}

/** Shows a carer's record we saved or just read. */
export async function showCarer(
    queryClient: QueryClient,
    id: string,
    now: MatrixDetail,
) {
    await put(queryClient, "matrix", id, now);
    void queryClient.invalidateQueries({
        queryKey: trainingKeys.overview("matrix"),
    });
}

/** After a save whose answer never came, only reading again tells. */
export const askAgain = (queryClient: QueryClient, section?: Section) =>
    void queryClient.invalidateQueries({
        queryKey: section ? trainingKeys.section(section) : trainingKeys.all,
    });

/** Sent at once or fails: nothing waits for the connection to come back. */
const AT_ONCE = { networkMode: "always" } as const;
/** The screens say what went wrong themselves, so no save toasts. */
const SEND_ONCE = { ...AT_ONCE, meta: { toast: false } } as const;

export const trainingMutations = {
    createCourse: (queryClient: QueryClient) =>
        mutationOptions({
            mutationFn: (input: CourseInput) => trainingApi.createCourse(input),
            ...SEND_ONCE,
            onSuccess: saved => showCourse(queryClient, saved),
        }),
    updateCourse: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (input: CourseInput) =>
                trainingApi.updateCourse(id, input),
            ...SEND_ONCE,
            onSuccess: saved => showCourse(queryClient, saved),
        }),
    /** Publishes a draft, or archives an active course. */
    moveCourse: (queryClient: QueryClient, id: string) =>
        mutationOptions({
            mutationFn: (to: "publish" | "archive") =>
                to === "publish"
                    ? trainingApi.publishCourse(id)
                    : trainingApi.archiveCourse(id),
            ...SEND_ONCE,
            onSuccess: saved => showCourse(queryClient, saved),
        }),
    exportMatrix: () =>
        mutationOptions({
            mutationFn: (filters: MatrixFilters) =>
                trainingApi.exportMatrix(filters),
            ...AT_ONCE,
        }),
    remind: (queryClient: QueryClient, carerId: string) =>
        mutationOptions({
            mutationFn: (input: ReminderInput) =>
                trainingApi.remind(carerId, input),
            ...SEND_ONCE,
            onSuccess: saved => showCarer(queryClient, carerId, saved),
        }),
    renew: (queryClient: QueryClient, carerId: string) =>
        mutationOptions({
            mutationFn: (courseId: string) =>
                trainingApi.renew(carerId, courseId),
            ...SEND_ONCE,
            onSuccess: saved => showCarer(queryClient, carerId, saved),
        }),
};
