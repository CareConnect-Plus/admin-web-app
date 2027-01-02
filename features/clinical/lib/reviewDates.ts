import { addMonths, addWeeks, format, parseISO } from "date-fns";

import type { ReviewCycle } from "@/features/clinical/types";

/** The next due day, one cycle after `day`. Both are calendar days (ISO). */
export function nextDueFrom(day: string, cycle: ReviewCycle) {
    const start = parseISO(day);
    const due = {
        TWO_WEEK: () => addWeeks(start, 2),
        MONTHLY: () => addMonths(start, 1),
        QUARTERLY: () => addMonths(start, 3),
        ANNUALLY: () => addMonths(start, 12),
    }[cycle]();
    return format(due, "yyyy-MM-dd");
}
