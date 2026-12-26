import { addMonths, addWeeks } from "date-fns";

import type { ReviewCycle } from "@/features/clinical/stubs/reviews";

/** The next due date for a cycle counted from `start`. */
export function nextDueFrom(start: Date, cycle: ReviewCycle) {
    switch (cycle) {
        case "TWO_WEEK":
            return addWeeks(start, 2);
        case "MONTHLY":
            return addMonths(start, 1);
        case "QUARTERLY":
            return addMonths(start, 3);
        case "ANNUALLY":
            return addMonths(start, 12);
    }
}
