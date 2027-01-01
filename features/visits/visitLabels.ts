import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    LocatedPin,
    MapPin,
    VisitRow,
    VisitStatus,
} from "@/features/visits/types";

/* What the visit values mean on screen (spec 0017). */

/** The live map's browser tab title, before any count is added. */
export const LIVE_MAP_TITLE = "Live visit map";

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

/**
 * A liveness concern: on site over 5 minutes without passing the check. A visit
 * that is over is checked out, whatever its last check said.
 */
export const needsAttention = (pin: MapPin) =>
    !isCheckedOut(pin) && pin.livenessStatus === "NEEDS_ATTENTION";

/** The live map's figures. Each visit is exactly one of the last three. */
export function countVisits(visits: readonly MapPin[]) {
    const checkedOut = visits.filter(isCheckedOut).length;
    const livenessConcerns = visits.filter(needsAttention).length;
    const active = visits.length - checkedOut;
    return {
        active,
        checkedIn: active - livenessConcerns,
        checkedOut,
        livenessConcerns,
    };
}

/** False when the map has nowhere to draw the visit. */
export const isLocated = (pin: MapPin): pin is LocatedPin =>
    pin.locationSource !== "UNAVAILABLE" &&
    typeof pin.latitude === "number" &&
    typeof pin.longitude === "number";

export const carerName = ({ carer }: Pick<MapPin, "carer">) =>
    carer?.name ?? "No carer assigned";
export const patientName = (visit: { patientName: string | null }) =>
    visit.patientName ?? "Unnamed patient";
