"use client";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    tableFilter,
    type FilterValues,
} from "@/components/patterns/data-table";
import { entityTypeLabel } from "@/features/audit/components/auditText";
import { ResetIcon } from "@/features/audit/icons";
import {
    AUDIT_ACTORS_STUB,
    AUDIT_ENTITY_TYPES,
    AUDIT_EVENT_TYPES,
} from "@/features/audit/stubs/auditLog";
import { FilterSelect } from "@/features/reports/components/ReportBits";
import { CustomRangePicker } from "@/features/reports/components/satisfaction/CustomRangePicker";
import { lastDays, type DateWindow } from "@/features/reports/lib/period";
import { humanizeEnum } from "@/lib/format";

/** ASSUMED: the Figma shows only the closed control, on "All time" (spec 0020). */
const PERIOD_DAYS = { "7d": 7, "30d": 30, "90d": 90 } as const;

export const AUDIT_FILTERS = {
    event: tableFilter.oneOf(AUDIT_EVENT_TYPES),
    actor: tableFilter.id(),
    entity: tableFilter.oneOf(AUDIT_ENTITY_TYPES),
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

/** Stands for "no filter" in a select, whose value cannot be null. */
const ALL = "all";

const EVENT_OPTIONS = [
    { value: ALL as typeof ALL, label: "All event types" },
    ...AUDIT_EVENT_TYPES.map(value => ({ value, label: humanizeEnum(value) })),
];
const ACTOR_OPTIONS = [
    { value: ALL, label: "All actors" },
    ...AUDIT_ACTORS_STUB.map(({ id, name }) => ({ value: id, label: name })),
];
const ENTITY_OPTIONS = [
    { value: ALL as typeof ALL, label: "All entity types" },
    ...AUDIT_ENTITY_TYPES.map(value => ({
        value,
        label: entityTypeLabel(value),
    })),
];
const PERIOD_OPTIONS = [
    { value: ALL, label: "All time" },
    { value: "7d", label: "Last 7 days" },
    { value: "30d", label: "Last 30 days" },
    { value: "90d", label: "Last 90 days" },
    { value: "custom", label: "Custom range" },
] as const;

/** 229px each at 1440px, giving way before the row wraps. */
const SELECT_CLASS =
    "min-w-40 flex-1 gap-1 sm:w-auto sm:max-w-57.25 [&>span]:leading-[normal]";

const orNull = <V extends string>(value: V | typeof ALL) =>
    value === ALL ? null : (value as V);

/** The four filters above the log, and Reset. */
export function AuditFilterBar({
    values,
    onChange,
    onReset,
    logIsEmpty,
}: {
    values: AuditFilterValues;
    onChange: (values: Partial<AuditFilterValues>) => void;
    onReset: () => void;
    /** No event was ever recorded, so there is nothing to filter. */
    logIsEmpty: boolean;
}) {
    const customWindow =
        values.period === "custom" ? auditWindow(values) : null;

    const reset = (
        <Button
            variant="secondary"
            size="sm"
            onClick={onReset}
            className="gap-2 font-semibold"
        >
            <ResetIcon data-icon="inline-start" className="size-5" />
            Reset
        </Button>
    );

    return (
        <section
            aria-label="Filters"
            className="border-border bg-card flex flex-wrap items-end gap-4 rounded-md border px-5.75 py-3.75"
        >
            <FilterSelect
                label="Event Types"
                value={values.event ?? ALL}
                options={EVENT_OPTIONS}
                onChange={value => onChange({ event: orNull(value) })}
                className={SELECT_CLASS}
            />
            <FilterSelect
                label="Actors"
                value={values.actor ?? ALL}
                options={ACTOR_OPTIONS}
                onChange={value => onChange({ actor: orNull(value) })}
                className={SELECT_CLASS}
            />
            <FilterSelect
                label="Affected Entity"
                value={values.entity ?? ALL}
                options={ENTITY_OPTIONS}
                onChange={value => onChange({ entity: orNull(value) })}
                className={SELECT_CLASS}
            />
            <FilterSelect
                label="Date Range"
                value={values.period ?? ALL}
                options={PERIOD_OPTIONS}
                onChange={value =>
                    onChange({
                        period: orNull(value),
                        range: value === "custom" ? lastDays(30) : null,
                    })
                }
                className={SELECT_CLASS}
            />
            {customWindow && (
                <CustomRangePicker
                    value={customWindow}
                    onChange={range => onChange({ range })}
                />
            )}
            {logIsEmpty ? (
                <DisabledReason reason="No events to filter">
                    {reset}
                </DisabledReason>
            ) : (
                reset
            )}
        </section>
    );
}
