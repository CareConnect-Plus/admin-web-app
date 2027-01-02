import {
    tableFilter,
    type FilterValues,
} from "@/components/patterns/data-table";
import { lastDays, type DateWindow } from "@/features/reports/lib/period";

/** ASSUMED: the Figma shows only the closed control, on "All time" (spec 0020). */
const PERIOD_DAYS = { "7d": 7, "30d": 30, "90d": 90 } as const;

/**
 * The filters a link keeps. Event and entity are free text, because the API
 * owns their values and a link may name one it no longer lists.
 */
export const AUDIT_FILTERS = {
    event: tableFilter.text(),
    actor: tableFilter.id(),
    entity: tableFilter.text(),
    period: tableFilter.oneOf(["7d", "30d", "90d", "custom"]),
    range: tableFilter.isoDateRange(),
};

export type AuditFilterValues = FilterValues<typeof AUDIT_FILTERS>;

/** The days the date filter covers, or null for all time. */
export function auditWindow({
    period,
    range,
}: Pick<AuditFilterValues, "period" | "range">): DateWindow | null {
    if (period === null) return null;
    if (period === "custom") return range ?? lastDays(30);
    return lastDays(PERIOD_DAYS[period]);
}

/** What the list and the export are both asked for. */
export type AuditView = { filters: AuditFilterValues; search: string };

/** The server's inputs for a view. "Last 7 days" ends on the day this is asked. */
export function auditParams({ filters, search }: AuditView) {
    const { event, entity, actor } = filters;
    return {
        ...(event ? { event } : {}),
        ...(entity ? { entity } : {}),
        ...(search ? { search } : {}),
        ...(actor ? { actorId: actor } : {}),
        ...auditWindow(filters),
    };
}

/** ASSUMED: a CSV, as the contract does not name the format. */
export function auditFileName(filters: AuditFilterValues) {
    const window = auditWindow(filters);
    return window
        ? `platform-audit-log-${window.from}-to-${window.to}.csv`
        : "platform-audit-log.csv";
}

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/**
 * True for an id the API could know. Anything else in a link is never sent:
 * "filters" or "export" would reach another endpoint.
 */
export const isUuid = (id: string) => UUID.test(id);
