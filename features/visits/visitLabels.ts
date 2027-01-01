import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    LocatedPin,
    MapPin,
    VisitRow,
    VisitStatus,
} from "@/features/visits/types";

/* What the visit values mean on screen (spec 0017). */

/** Each visit status's words and tone. Read it with `styleOf`. */
export const VISIT_STATUS: Record<VisitStatus, StatusStyle> = {
    UPCOMING: { label: "Upcoming", tone: "neutral" },
    ACTIVE: { label: "Active", tone: "info" },
    COMPLETED: { label: "Completed", tone: "success" },
    MISSED: { label: "Missed", tone: "warning" },
    CANCELLED: { label: "Canceled", tone: "danger" },
    OVERDUE: { label: "Overdue", tone: "warning" },
};

/** The medication record's state on a visit, as the API docs name them. */
export const EMAR_STATUS: Record<
    "NOT_REQUIRED" | "NOT_STARTED" | "PENDING" | "COMPLETED",
    StatusStyle
> = {
    NOT_REQUIRED: { label: "Not required", tone: "neutral" },
    NOT_STARTED: { label: "Not yet", tone: "neutral" },
    PENDING: { label: "Pending", tone: "warning" },
    COMPLETED: { label: "Completed", tone: "success" },
};

/**
 * The list's Duration: how long the visit took, or the planned length before
 * it starts. Otherwise why there is none: the API sends no time until check
 * out.
 */
export function visitDuration({
    status,
    actualMinutes,
    scheduledMinutes,
}: Pick<VisitRow, "status" | "actualMinutes" | "scheduledMinutes">):
    { minutes: number } | { missing: string } {
    if (typeof actualMinutes === "number") return { minutes: actualMinutes };
    if (status === "UPCOMING" || status === "OVERDUE")
        return { minutes: scheduledMinutes };
    if (status === "MISSED" || status === "CANCELLED")
        return { missing: "Did not take place" };
    return { missing: "Not checked out yet" };
}

/** ASSUMED: a visit on the live map is COMPLETED once the carer checks out. */
export const isCheckedOut = (pin: MapPin) =>
    pin.visitStatus === "COMPLETED" || pin.locationSource === "CHECK_OUT";

/** On site over 5 minutes without passing the liveness check. */
export const needsAttention = (pin: MapPin) =>
    pin.livenessStatus === "NEEDS_ATTENTION";

/** False when the map has nowhere to draw the visit. */
export const isLocated = (pin: MapPin): pin is LocatedPin =>
    pin.locationSource !== "UNAVAILABLE" &&
    typeof pin.latitude === "number" &&
    typeof pin.longitude === "number";

export const carerName = ({ carer }: Pick<MapPin, "carer">) =>
    carer?.name ?? "No carer assigned";
export const patientName = (visit: { patientName: string | null }) =>
    visit.patientName ?? "Unnamed patient";
