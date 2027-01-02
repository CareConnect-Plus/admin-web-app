import type { Domain, Schema } from "@/lib/api/types";

/** One row of the platform audit log (spec 0020). */
export type AuditEvent = Domain<
    Schema<"AuditRow">,
    | "entity"
    | "entityId"
    | "entityName"
    | "actorId"
    | "actorName"
    | "actorRole"
    | "ipAddress"
>;

/** One field of a record, before and after the event. */
export type AuditChange = Domain<
    Schema<"Change">,
    "field" | "before" | "after"
>;

/** One event in full, as the record drawer shows it. */
export type AuditRecord = Domain<
    Schema<"AuditDetail">,
    "sessionId" | "userAgent" | "note",
    { event: AuditEvent; changes: AuditChange[] }
>;

/** The values the event and entity filters offer. */
export type AuditFilters = Domain<Schema<"Filters">>;
