import { auditParams, type AuditView } from "@/features/audit/lib/filters";
import type {
    AuditEvent,
    AuditFilters,
    AuditRecord,
} from "@/features/audit/types";
import { apiClient } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

/*
 * The platform audit log calls (spec 0020), on the platform portal only. All
 * of them only read, and need `PLATFORM_MONITORING.read`; for the export that
 * is ASSUMED.
 */
const AUDIT_LOGS = "/api/v1/admin/sys/audit-logs";

/** Every event there is takes the server longer than the usual 30 seconds. */
const EXPORT_TIMEOUT_MS = 120_000;

/** The contract lets an empty field be null or missing. Here it is null. */
const completeEvent = (event: AuditEvent): AuditEvent => ({
    ...event,
    entity: event.entity ?? null,
    entityId: event.entityId ?? null,
    entityName: event.entityName ?? null,
    actorId: event.actorId ?? null,
    actorName: event.actorName ?? null,
    actorRole: event.actorRole ?? null,
    ipAddress: event.ipAddress ?? null,
});

const completeRecord = (record: AuditRecord): AuditRecord => ({
    event: completeEvent(record.event),
    sessionId: record.sessionId ?? null,
    userAgent: record.userAgent ?? null,
    note: record.note ?? null,
    changes: record.changes.map(change => ({
        field: change.field ?? null,
        before: change.before ?? null,
        after: change.after ?? null,
        changed: change.changed,
    })),
});

/** `page` is 0 based, as the API counts. */
export type AuditListParams = AuditView & { page: number; size: number };

export const auditApi = {
    /** Newest first. */
    async list(
        { page, size, ...view }: AuditListParams,
        signal?: AbortSignal,
    ): Promise<Page<AuditEvent>> {
        const { data } = await apiClient.get<Page<AuditEvent>>(AUDIT_LOGS, {
            params: { ...auditParams(view), page, size },
            signal,
        });
        return { ...data, items: data.items.map(completeEvent) };
    },
    async record(id: string, signal?: AbortSignal): Promise<AuditRecord> {
        const { data } = await apiClient.get<AuditRecord>(
            `${AUDIT_LOGS}/${encodeURIComponent(id)}`,
            { signal },
        );
        return completeRecord(data);
    },
    async filters(signal?: AbortSignal): Promise<AuditFilters> {
        const { data } = await apiClient.get<AuditFilters>(
            `${AUDIT_LOGS}/filters`,
            { signal },
        );
        return data;
    },
    /** The server's own file, with every event that matches. */
    async exportLog(view: AuditView): Promise<Blob> {
        const { data } = await apiClient.get<Blob>(`${AUDIT_LOGS}/export`, {
            params: auditParams(view),
            responseType: "blob",
            timeout: EXPORT_TIMEOUT_MS,
            headers: { Accept: "text/csv, */*" },
        });
        return data;
    },
};
