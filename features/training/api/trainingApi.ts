import type {
    CourseDetail,
    CourseInput,
    CourseRow,
    CourseStatus,
    CourseSummary,
    MatrixDetail,
    MatrixRow,
    MatrixStatus,
    MatrixSummary,
    ReminderInput,
} from "@/features/training/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The Training & LMS calls (spec 0030). The path is fixed to the tenant prefix,
 * not `adminPath`: the platform portal has no training.
 */
const path = (...parts: string[]) =>
    ["/api/v1/admin/tenant/training", ...parts.map(encodeURIComponent)].join(
        "/",
    );

/**
 * A publish assigns and tells many carers, and a file takes time to build, so
 * these wait longer than the usual 30 seconds.
 */
const SLOW = { timeout: 120_000 } as const;

/** A filter that is off is left out of the request. */
type Filters<Status extends string> = {
    status?: Status;
    search?: string;
    staffTypeId?: string;
};
/** 0 based, as the API counts. */
type Paging = { page: number; size: number };
export type CourseListParams = Filters<CourseStatus> & Paging;
export type MatrixFilters = Filters<MatrixStatus>;
export type MatrixListParams = MatrixFilters & Paging;

async function get<T>(url: string, signal?: AbortSignal, params?: object) {
    const { data } = await apiClient.get<T>(url, { params, signal });
    return data;
}
async function post<T>(url: string, body: object = {}, config = {}) {
    const { data } = await apiClient.post<T>(url, body, config);
    return data;
}

export const trainingApi = {
    courses: (params: CourseListParams, signal?: AbortSignal) =>
        get<Page<CourseRow>>(path("courses"), signal, params),
    courseSummary: (signal?: AbortSignal) =>
        get<CourseSummary>(path("courses", "summary"), signal),
    course: (id: string, signal?: AbortSignal) =>
        get<CourseDetail>(path("courses", id), signal),
    /** `publish: true` also assigns it. `MATERIAL_REQUIRED`, `QUESTION_REQUIRED`. */
    createCourse: (input: CourseInput) =>
        post<CourseDetail>(path("courses"), input, SLOW),
    /** Takes the whole course. Each material keeps its id, and so its progress. */
    async updateCourse(id: string, input: CourseInput) {
        const { data } = await apiClient.put<CourseDetail>(
            path("courses", id),
            input,
            SLOW,
        );
        return data;
    },
    /** Assigns it to every active carer of its staff types, and tells them. */
    publishCourse: (id: string) =>
        post<CourseDetail>(path("courses", id, "publish"), {}, SLOW),
    archiveCourse: (id: string) =>
        post<CourseDetail>(path("courses", id, "archive"), {}, SLOW),

    matrix: (params: MatrixListParams, signal?: AbortSignal) =>
        get<Page<MatrixRow>>(path("matrix"), signal, params),
    matrixSummary: (signal?: AbortSignal) =>
        get<MatrixSummary>(path("matrix", "summary"), signal),
    /** Every matching carer, from every page. */
    async exportMatrix(filters: MatrixFilters) {
        const { data } = await apiClient.get<Blob>(path("matrix", "export"), {
            params: filters,
            responseType: "blob",
            headers: { Accept: "text/csv, */*" },
            ...SLOW,
        });
        return data;
    },
    carer: (id: string, signal?: AbortSignal) =>
        get<MatrixDetail>(path("matrix", id), signal),
    remind: (carerId: string, input: ReminderInput) =>
        post<MatrixDetail>(path("matrix", carerId, "reminder"), input),
    /** Clears the old attempt. 409 `NOT_EXPIRING`. */
    renew: (carerId: string, courseId: string) =>
        post<MatrixDetail>(
            path("matrix", carerId, "courses", courseId, "renew"),
        ),
};
