/*
 * The limits Clinical Management's forms keep (spec 0011). The API docs give
 * only the threshold ranges. The rest are ours, until the backend confirms its
 * own.
 */

/** ASSUMED: the shortest sign off, interaction and completion note. */
export const DECISION_NOTE_MIN = 20;
/** ASSUMED: the shortest follow up note on a missed dose. */
export const FOLLOW_UP_NOTE_MIN = 10;
/** ASSUMED: the longest clinical note. */
export const CLINICAL_NOTE_MAX = 2000;
/** ASSUMED: the longest note on a review's schedule. */
export const SCHEDULE_NOTES_MAX = 500;
/** ASSUMED: days past the due date before a review counts as overdue. */
export const OVERDUE_DAYS = { min: 1, max: 30 };

/** From the API docs. */
export const BREACH_SCORE = { min: 1, max: 20 };
/** From the API docs. */
export const DATA_GAP_HOURS = { min: 1, max: 168 };

/** A full NEWS2 score comes from this many readings. */
export const NEWS2_PARAMETERS = 7;
/** One reading with this many points is a breach by itself (API docs). */
export const SINGLE_BREACH_POINTS = 3;

/** Every clinical list shows this many at a time. */
export const LIST_PAGE_SIZE = 6;
/** How often the open eMAR page asks again. */
export const EMAR_REFRESH_SECONDS = 60;

/** Whole numbers only, in range: "24" fits 1 to 720, "24h" does not. */
export const isWholeWithin = (
    text: string,
    { min, max }: { min: number; max: number },
) => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
