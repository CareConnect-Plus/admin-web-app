import { HttpResponse } from "msw/http";

import {
    customWindow,
    daysIn,
    lastDays,
    priorWindow,
    type DateWindow,
} from "@/features/reports/lib/period";
import {
    CARE_REPORTS,
    type CarerRating,
    type RatedVisit,
    type Satisfaction,
} from "@/features/reports/types";
import {
    careReports,
    mockRatedCarerId,
    RATED_CARERS,
    ratingsIn,
    type MockRating,
} from "@/mocks/fixtures/reports";
import {
    found,
    invalid,
    notFound,
    pageOf,
    tenantGroup,
} from "@/mocks/tenantGroup";

/*
 * The mock `reports` group (spec 0014). Every line here fakes a backend rule
 * (`STUB:`). The API docs name no errors for these endpoints, and no fields for
 * the care ones, so those are ASSUMED: (see `features/reports/lib/careFields.ts`).
 */

const on = tenantGroup("/api/v1/admin/tenant/reports", "REPORTS_ANALYTICS");

type Rated = MockRating & { rating: number };
const ratedIn = (window: DateWindow) =>
    ratingsIn(window).filter((visit): visit is Rated => visit.rating !== null);
const isLow = ({ rating }: Rated) => rating <= 2;
const mean = (visits: Rated[]) =>
    visits.length === 0
        ? null
        : visits.reduce((sum, { rating }) => sum + rating, 0) / visits.length;

/** The period asked for, or the last 30 days. ASSUMED: the default. */
function windowOf(query: URLSearchParams) {
    const [from, to] = [query.get("from"), query.get("to")];
    return from || to ? customWindow(from, to) : lastDays(30);
}
/** Answers for the period, or refuses one that is not real. */
const during =
    (answer: (window: DateWindow, query: URLSearchParams) => object) =>
    ({ query }: { query: URLSearchParams }) => {
        const window = windowOf(query);
        return window
            ? answer(window, query)
            : invalid("Choose a valid date range.");
    };

const satisfaction = during((window): Satisfaction => {
    const rated = ratedIn(window);
    return {
        summary: {
            ...window,
            averageRating: mean(rated),
            previousAverage: mean(ratedIn(priorWindow(window))),
            ratedVisits: rated.length,
            unratedVisits: ratingsIn(window).length - rated.length,
            lowRatedVisits: rated.filter(isLow).length,
        },
        // Only the days with ratings, so the screen must fill the rest.
        trend: daysIn(window).flatMap(date => {
            const day = rated.filter(visit => visit.day === date);
            return day.length === 0
                ? []
                : [{ date, averageRating: mean(day), ratedVisits: day.length }];
        }),
    };
});

const carers = during((window, query) => {
    const rated = ratedIn(window);
    const rows = RATED_CARERS.map(({ n, name, type }): CarerRating => {
        const own = rated.filter(
            ({ carerId }) => carerId === mockRatedCarerId(n),
        );
        return {
            carerId: mockRatedCarerId(n),
            carerName: name,
            staffTypeName: type,
            averageRating: mean(own),
            ratedVisits: own.length,
            lowRatedVisits: own.filter(isLow).length,
        };
    });
    return pageOf(
        query,
        rows.filter(
            row =>
                rated.length > 0 &&
                (query.get("lowOnly") !== "true" || row.lowRatedVisits > 0) &&
                found(query, row.carerName),
        ),
    );
});

const ratedVisits = during((window, query) => {
    const carerId = query.get("carerId");
    return pageOf(
        query,
        ratedIn(window)
            .filter(
                visit =>
                    (!carerId || visit.carerId === carerId) &&
                    (query.get("lowOnly") !== "true" || isLow(visit)),
            )
            .reverse()
            .map((visit): RatedVisit => ({
                visitId: visit.visitId,
                visitRef: visit.visitRef,
                scheduledStart: visit.scheduledStart,
                patientName: visit.patientName,
                carerName: visit.carerName,
                rating: visit.rating,
                feedback: visit.feedback,
                ratedAt: visit.ratedAt,
            })),
    );
});

/** One care report for its period, or a 404 for a name the API does not know. */
const care =
    (
        answer: (
            report: { rows: object[]; summary: object },
            query: URLSearchParams,
        ) => object,
    ) =>
    ({ id, query }: { id: string; query: URLSearchParams }) => {
        const report = CARE_REPORTS.find(name => name === id);
        if (!report) return notFound();
        return during(window => answer(careReports[report](window), query))({
            query,
        });
    };

const csv = (rows: object[]) =>
    [Object.keys(rows[0] ?? {}), ...rows.map(row => Object.values(row))]
        .map(cells => cells.map(cell => `"${cell ?? ""}"`).join(","))
        .join("\r\n");

export const reportsHandlers = [
    on("get", "/satisfaction", satisfaction),
    on("get", "/satisfaction/carers", carers),
    on("get", "/satisfaction/visits", ratedVisits),
    on(
        "get",
        "/care/:id",
        care(({ rows }, query) =>
            pageOf(
                query,
                rows.filter(row =>
                    found(query, ...Object.values(row).map(String)),
                ),
            ),
        ),
    ),
    on(
        "get",
        "/care/:id/summary",
        care(({ summary }) => summary),
    ),
    on(
        "get",
        "/care/:id/export",
        care(
            ({ rows }) =>
                new HttpResponse(csv(rows), {
                    headers: { "Content-Type": "text/csv" },
                }),
        ),
    ),
];
