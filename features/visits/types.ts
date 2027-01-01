import type { Domain, Schema } from "@/lib/api/types";

/*
 * Visits & Operations domain types, built from the wire schemas (spec 0005,
 * spec 0017). The contract marks each field it always sends; the rest can be
 * null. The statuses are open strings on the wire, so read them through
 * `visitLabels.ts`.
 */

/** Every key of `T` except the ones the contract always sends. */
type Others<T, Sent extends keyof T> = Exclude<keyof T, Sent>;

/**
 * ASSUMED: every word but UPCOMING, which the API docs name. The others follow
 * the summary's counts.
 */
export const VISIT_STATUSES = [
    "UPCOMING",
    "ACTIVE",
    "COMPLETED",
    "MISSED",
    "CANCELLED",
    "OVERDUE",
] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];

export type VisitCarer = Domain<Schema<"TenantOperationsPerson">, "avatarUrl">;

export type VisitSummary = Domain<Schema<"VisitSummary">>;

/** One row of the visits table. `actualMinutes` is null until check out. */
export type VisitRow = Domain<
    Schema<"VisitRow">,
    Others<Schema<"VisitRow">, "id" | "scheduledMinutes" | "status" | "carer">,
    { carer: VisitCarer | null }
>;

/** A check in or check out. No coordinates when GPS was unavailable. */
export type GpsPoint = Domain<Schema<"GpsPoint">, "latitude" | "longitude">;
export type VisitRating = Domain<Schema<"Rating">, "feedback" | "ratedAt">;

export type VisitDetail = Domain<
    Schema<"VisitDetail">,
    | "actualEnd"
    | "actualMinutes"
    | "actualStart"
    | "cancelReason"
    | "emarStatus"
    | "patientCode"
    | "patientId"
    | "patientName"
    | "scheduledEnd"
    | "scheduledStart"
    | "serviceType"
    | "visitDate"
    | "visitNote"
    | "visitRef",
    {
        carer: VisitCarer | null;
        checkIn: GpsPoint | null;
        checkOut: GpsPoint | null;
        rating: VisitRating | null;
    }
>;

/**
 * One visit on the live map: on site now, or checked out today. The position
 * is where the carer checked in or out, not a moving one.
 * ASSUMED: every pin names its visit, though the contract does not promise it.
 */
export type MapPin = Domain<
    Schema<"MapPin">,
    Others<Schema<"MapPin">, "visitId" | "carer">,
    { carer: VisitCarer | null }
>;
/** A pin the map can draw. */
export type LocatedPin = MapPin & { latitude: number; longitude: number };

export type MapSummary = Domain<Schema<"MapSummary">>;

export type LiveMap = Domain<
    Schema<"LiveMap">,
    "updatedAt",
    { summary: MapSummary | null; visits: MapPin[] }
>;
