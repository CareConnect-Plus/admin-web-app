import { http, HttpResponse } from "msw/http";

import {
    VISIT_STATUSES,
    type LiveMap,
    type MapPin,
    type VisitRow,
    type VisitStatus,
    type VisitSummary,
} from "@/features/visits/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { toIsoDate } from "@/lib/format";
import { mockCaller, requirePermission } from "@/mocks/caller";
import {
    LATE_CONCERN,
    MOCK_VISITS_NOW,
    type MockVisit,
} from "@/mocks/fixtures/visits";
import { apiError, mockLatency } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `visits` group (spec 0017): the read only Visits & Operations
 * endpoints, backed by the mock store. Every line here fakes a backend rule
 * (`STUB:`).
 */

const VISITS = "/api/v1/admin/tenant/visits";

/** One endpoint, for a tenant admin who may read visits. */
function onGet(
    path: string,
    answer: (
        query: URLSearchParams,
        params: Record<string, unknown>,
    ) => Response | object,
) {
    return http.get(apiUrl(`${VISITS}${path}`), async ({ request, params }) => {
        await mockLatency();
        const auth = mockCaller(request, "TENANT");
        if (auth.error) return auth.error;
        const denied = requirePermission(auth.caller, "VISITS_OPERATIONS.read");
        if (denied) return denied;
        const body = answer(new URL(request.url).searchParams, params);
        return body instanceof Response ? body : HttpResponse.json(body);
    });
}

const toRow = ({ detail }: MockVisit): VisitRow => ({
    id: detail.id,
    visitRef: detail.visitRef,
    patientId: detail.patientId,
    patientName: detail.patientName,
    patientCode: detail.patientCode,
    serviceType: detail.serviceType,
    scheduledStart: detail.scheduledStart,
    scheduledEnd: detail.scheduledEnd,
    scheduledMinutes: detail.scheduledMinutes,
    actualMinutes: detail.actualMinutes,
    carer: detail.carer,
    status: detail.status,
});

function list(query: URLSearchParams) {
    const status = query.get("status") ?? "ALL";
    if (status !== "ALL" && !VISIT_STATUSES.some(known => known === status))
        return apiError(400, "INVALID_STATUS", "Unknown visit status.");
    const search = (query.get("search") ?? "").trim().toLowerCase();
    const from = query.get("from");
    const to = query.get("to");
    const carerId = query.get("carerId");
    if (from && to && from > to)
        return apiError(
            400,
            "INVALID_DATE_RANGE",
            "The start date is after the end date.",
        );

    const rows = getMockStore()
        .visits.map(toRow)
        .filter(row => {
            const day = row.scheduledStart ? toIsoDate(row.scheduledStart) : "";
            return (
                (status === "ALL" || row.status === status) &&
                [
                    row.patientName,
                    row.patientCode,
                    row.visitRef,
                    row.carer?.name,
                ].some(value => value?.toLowerCase().includes(search)) &&
                (!carerId || row.carer?.id === carerId) &&
                (!from || day >= from) &&
                (!to || day <= to)
            );
        });
    if (status === "UPCOMING") rows.reverse();

    const page = Math.max(0, Number(query.get("page")) || 0);
    const size = Math.max(1, Number(query.get("size")) || 10);
    return {
        items: rows.slice(page * size, page * size + size),
        page,
        size,
        totalItems: rows.length,
        totalPages: Math.ceil(rows.length / size),
    } satisfies Page<VisitRow>;
}

function summary(): VisitSummary {
    const { visits } = getMockStore();
    const count = (status: VisitStatus) =>
        visits.filter(({ detail }) => detail.status === status).length;
    return {
        total: visits.length,
        active: count("ACTIVE"),
        cancelled: count("CANCELLED"),
        completed: count("COMPLETED"),
        missed: count("MISSED"),
        overdue: count("OVERDUE"),
        upcoming: count("UPCOMING"),
    };
}

function liveMap(): LiveMap {
    const store = getMockStore();
    store.liveMapOpenedAt ??= Date.now();
    const now = MOCK_VISITS_NOW + Date.now() - store.liveMapOpenedAt;

    const lateAt = MOCK_VISITS_NOW + LATE_CONCERN.afterMs;
    const visits = store.visits.flatMap(({ detail, live }): MapPin[] => {
        if (!live || !detail.actualStart) return [];
        const until = detail.actualEnd ? Date.parse(detail.actualEnd) : now;
        return [
            {
                ...live,
                ...(detail.visitRef === LATE_CONCERN.ref &&
                    now >= lateAt && {
                        livenessStatus: "NEEDS_ATTENTION",
                        livenessAt: new Date(lateAt).toISOString(),
                    }),
                visitId: detail.id,
                visitRef: detail.visitRef,
                visitStatus: detail.status,
                carer: detail.carer,
                patientId: detail.patientId,
                patientName: detail.patientName,
                startedAt: detail.actualStart,
                elapsedSeconds: Math.floor(
                    (until - Date.parse(detail.actualStart)) / 1000,
                ),
            },
        ];
    });
    const concerns = visits.filter(
        pin => pin.livenessStatus === "NEEDS_ATTENTION",
    ).length;
    const checkedOut = visits.filter(
        pin => pin.visitStatus === "COMPLETED",
    ).length;
    return {
        summary: {
            activeVisits: visits.length,
            checkedIn: visits.length - checkedOut - concerns,
            checkedOut,
            livenessConcerns: concerns,
        },
        areas: [...new Set(visits.flatMap(pin => pin.area ?? []))].sort(),
        visits,
        refreshSeconds: 30,
        updatedAt: new Date(now).toISOString(),
    };
}

// The fixed paths come before `/:visitId`, which would also match them.
export const visitsHandlers = [
    onGet("", list),
    onGet("/summary", summary),
    onGet("/live-map", liveMap),
    onGet(
        "/:visitId",
        (_query, { visitId }) =>
            getMockStore().visits.find(({ detail }) => detail.id === visitId)
                ?.detail ??
            apiError(404, "VISIT_NOT_FOUND", "This visit does not exist."),
    ),
];
