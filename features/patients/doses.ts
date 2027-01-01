import { listText, plural } from "@/features/patients/patientLabels";

/*
 * When a medication is taken, on the care plan, the health profile and the Add
 * Patient form. The API wants dose times unless it is taken as needed
 * (`TIMES_REQUIRED`), and days when it is not taken every day
 * (`DAYS_REQUIRED`).
 */

const AS_NEEDED = "As needed";
/** ASSUMED: the API confirms "Twice daily", "Twice weekly" and "As needed". */
const TIMES: Record<string, number> = {
    "Once daily": 1,
    "Twice daily": 2,
    "Three times daily": 3,
    "Twice weekly": 1,
    [AS_NEEDED]: 0,
};
const DAYS: Record<string, number> = { "Twice weekly": 2 };

export const DOSE_FREQUENCIES = Object.keys(TIMES);

/** The choices, with one already on the record that is not among them. */
export const frequencyOptions = (current: string | null | undefined) =>
    current && !DOSE_FREQUENCIES.includes(current)
        ? [...DOSE_FREQUENCIES, current]
        : DOSE_FREQUENCIES;

export const takesTimes = (frequency: string | null | undefined) =>
    Boolean(frequency) && frequency !== AS_NEEDED;
export const takesDays = (frequency: string | null | undefined) =>
    Boolean(frequency && DAYS[frequency]);

const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;
export const TIME_HELP = "Enter a 24 hour time like 09:30";
export const timeOk = (value: string) => TIME.test(value.trim());
/** "9:05" as "09:05". */
export const padTime = (value: string) => value.trim().padStart(5, "0");

const pieces = (text: string) => text.split(/[\s,]+/).filter(Boolean);
/** "8:00, 20:00" as ["08:00", "20:00"]. */
export const parseTimes = (text: string) => pieces(text).map(padTime);

/** What is wrong with the typed times, or null. */
export function timesProblem(
    frequency: string | null | undefined,
    text: string,
): string | null {
    if (!takesTimes(frequency)) return null;
    const times = pieces(text);
    if (times.length === 0) return "Enter the scheduled time";
    if (!times.every(timeOk))
        return times.length === 1
            ? TIME_HELP
            : "Enter 24 hour times like 08:00, 20:00";
    const needed = TIMES[frequency ?? ""];
    return needed && times.length !== needed
        ? `Enter ${plural(needed, "time")}, such as ${["08:00", "14:00", "20:00"].slice(0, needed).join(", ")}`
        : null;
}

/** What is wrong with the chosen days, or null. */
export function daysProblem(
    frequency: string | null | undefined,
    days: readonly string[],
): string | null {
    const needed = DAYS[frequency ?? ""];
    return needed && days.length !== needed
        ? `Choose ${plural(needed, "day")}`
        : null;
}

/* The health profile sends times and days as one text each. */
export const readTimes = (text: string | null) =>
    (text?.match(/\d{1,2}:\d{2}/g) ?? []).map(padTime);
export const readDays = (text: string | null): string[] =>
    text?.toUpperCase().match(/MON|TUE|WED|THU|FRI|SAT|SUN/g) ?? [];

/** "08:00 and 20:00 · Twice daily". */
export const doseText = (times: readonly string[], frequency: string | null) =>
    [listText(times), frequency].filter(Boolean).join(" · ");
