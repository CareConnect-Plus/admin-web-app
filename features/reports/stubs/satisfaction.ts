/*
 * Placeholder post visit ratings for Satisfaction rating (spec 0014). Every
 * value is a stub until the reporting endpoints exist: the API will return
 * the window's figures, daily series and per carer rows. Here they are all
 * derived from one list of rated visits, so the cards, chart and table agree.
 */

import {
    daysAgo,
    daysIn,
    priorWindow,
    today,
    type DateWindow,
} from "@/features/reports/lib/period";
import { CARERS, type ReportCarer } from "@/features/reports/stubs/people";

/** ASSUMED: a rating below this many stars is low rated. */
export const LOW_RATING_BELOW = 3;

/** How far back the stub has ratings. An older custom range shows the empty state. */
const HISTORY_DAYS = 180; // STUB:

export type RatedVisit = {
    visitId: string;
    /** ISO day of the visit. */
    date: string;
    carerId: string;
    /** 1 to 5 stars, or null when the patient skipped the rating. */
    rating: number | null;
};

/** How each carer tends to be rated: a base and the spread around it. */
const CARER_PROFILES: { carer: ReportCarer; base: number; spread: number }[] = [
    { carer: CARERS.sarah, base: 4.7, spread: 0.6 }, // STUB:
    { carer: CARERS.esther, base: 0, spread: 0 }, // STUB: no visits yet
    { carer: CARERS.sola, base: 4.0, spread: 1.4 }, // STUB:
    { carer: CARERS.gbemi, base: 3.0, spread: 1.8 }, // STUB:
    { carer: CARERS.nneka, base: 3.3, spread: 1.6 }, // STUB:
    { carer: CARERS.solomon, base: 4.3, spread: 1.0 }, // STUB:
    { carer: CARERS.mercy, base: 4.5, spread: 0.8 }, // STUB:
];

/** A small seeded random source, so a calendar day always gets the same visits. */
function seeded(seed: number) {
    let state = seed % 2147483647;
    if (state <= 0) state += 2147483646;
    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
}

function dayNumber(day: string) {
    return Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

/** The rated visits on one day: one to three, each with a carer and a rating. */
function visitsOn(day: string): RatedVisit[] {
    const n = dayNumber(day);
    const random = seeded(n * 7919 + 13);
    const rated = CARER_PROFILES.filter(p => p.base > 0);
    const count = 1 + Math.floor(random() * 3);
    return Array.from({ length: count }, (_, i) => {
        const profile = rated[Math.floor(random() * rated.length)];
        const skipped = random() < 0.2;
        const raw = profile.base + (random() - 0.5) * 2 * profile.spread;
        return {
            visitId: `VIS-${String((n % 90000) * 4 + i).padStart(5, "0")}`,
            date: day,
            carerId: profile.carer.id,
            rating: skipped ? null : Math.min(5, Math.max(1, Math.round(raw))),
        };
    });
}

/** Every rated visit the stub holds inside `window`. */
function visitsIn(window: DateWindow): RatedVisit[] {
    const oldest = daysAgo(HISTORY_DAYS - 1, today());
    const newest = today();
    return daysIn(window)
        .filter(day => day >= oldest && day <= newest)
        .flatMap(visitsOn); // STUB: becomes the ratings query
}

const ratingsOf = (visits: readonly RatedVisit[]) =>
    visits.flatMap(v => (v.rating === null ? [] : [v.rating]));

const average = (values: readonly number[]) =>
    values.length === 0
        ? null
        : values.reduce((sum, v) => sum + v, 0) / values.length;

const roundTo1 = (value: number) => Math.round(value * 10) / 10;

export type RatingPoint = {
    /** ISO day. */
    date: string;
    /** The day of the month, for the x axis. */
    tick: string;
    /** The day's average rating, or null on a day with no ratings. */
    average: number | null;
    /** How many ratings the day's average is made of. */
    count: number;
};

export type CarerRatingRow = {
    carer: ReportCarer;
    /** The carer's average in the window, or null with no ratings. */
    average: number | null;
    rated: number;
    lowRated: number;
    /** The carer's latest low rated visit, which View visit opens. */
    latestLowVisitId: string | null;
};

export type SatisfactionReport = {
    window: DateWindow;
    /** The organization average, or null when nothing was rated. */
    average: number | null;
    /** The change against the window before, or null when either has no ratings. */
    change: number | null;
    rated: number;
    /** Visits the patient did not rate; left out of every average. */
    unrated: number;
    lowRated: number;
    series: RatingPoint[];
    carers: CarerRatingRow[];
};

/** The Satisfaction rating figures for `window`. */
export function satisfactionReport(window: DateWindow): SatisfactionReport {
    const visits = visitsIn(window);
    const ratings = ratingsOf(visits);
    const avg = average(ratings);
    const prior = average(ratingsOf(visitsIn(priorWindow(window))));

    const byDay = new Map<string, number[]>();
    for (const visit of visits) {
        if (visit.rating === null) continue;
        byDay.set(visit.date, [...(byDay.get(visit.date) ?? []), visit.rating]);
    }
    const series = daysIn(window).map(date => {
        const day = byDay.get(date) ?? [];
        const dayAverage = average(day);
        return {
            date,
            tick: String(Number(date.slice(8))),
            average: dayAverage === null ? null : roundTo1(dayAverage),
            count: day.length,
        };
    });

    // A window with no ratings at all is the empty state, carers included.
    const carers =
        ratings.length === 0
            ? []
            : CARER_PROFILES.map(({ carer }) => {
                  const own = visits.filter(v => v.carerId === carer.id);
                  const ownRatings = ratingsOf(own);
                  const low = own.filter(
                      v => v.rating !== null && v.rating < LOW_RATING_BELOW,
                  );
                  const ownAverage = average(ownRatings);
                  return {
                      carer,
                      average:
                          ownAverage === null ? null : roundTo1(ownAverage),
                      rated: ownRatings.length,
                      lowRated: low.length,
                      latestLowVisitId: low.at(-1)?.visitId ?? null,
                  };
              });

    return {
        window,
        average: avg === null ? null : roundTo1(avg),
        change:
            avg === null || prior === null
                ? null
                : roundTo1(roundTo1(avg) - roundTo1(prior)),
        rated: ratings.length,
        unrated: visits.length - ratings.length,
        lowRated: ratings.filter(r => r < LOW_RATING_BELOW).length,
        series,
        carers,
    };
}

/** The filter options. ASSUMED: Figma shows only Carer rating. */
export const RATING_FILTERS = [
    { value: "carer", label: "Carer rating" },
] as const;

export type RatingFilter = (typeof RATING_FILTERS)[number]["value"];
