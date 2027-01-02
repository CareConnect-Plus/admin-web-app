import {
    addDays,
    format,
    parseISO,
    startOfMonth,
    startOfQuarter,
    startOfWeek,
} from "date-fns";
import { enGB } from "date-fns/locale";

import { toIsoDate } from "@/lib/format";

/*
 * Calendar days in Lagos, whatever time zone the browser is in (spec 0010). A
 * day is read and written as a local date, so no time zone can move it.
 */
const toDay = (date: Date) => format(date, "yyyy-MM-dd");

export const todayInLagos = () => toIsoDate(new Date());

/** The day this many days from today, such as -1 for yesterday. */
export const dayFromToday = (days: number) =>
    toDay(addDays(parseISO(todayInLagos()), days));

/** "Nov 2026", from any day of that month. */
export const formatMonth = (date: string) =>
    format(parseISO(date), "MMM yyyy", { locale: enGB });

export const REPORT_PERIODS = ["weekly", "monthly", "quarterly"] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

/** This week, month or quarter so far. Weeks start on Monday. */
export function periodSoFar(period: ReportPeriod) {
    const to = todayInLagos();
    const today = parseISO(to);
    const from = {
        weekly: () => startOfWeek(today, { weekStartsOn: 1 }),
        monthly: () => startOfMonth(today),
        quarterly: () => startOfQuarter(today),
    }[period]();
    return { from: toDay(from), to };
}
