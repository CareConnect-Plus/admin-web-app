"use client";

import { TableSearch } from "@/components/patterns/data-table";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import { entityTypeLabel } from "@/features/audit/components/auditText";
import type { ActorChoice } from "@/features/audit/hooks/useActorChoices";
import { ResetIcon } from "@/features/audit/icons";
import {
    auditWindow,
    type AuditFilterValues,
} from "@/features/audit/lib/filters";
import type { AuditFilters } from "@/features/audit/types";
import { FilterSelect } from "@/features/reports/components/ReportBits";
import { CustomRangePicker } from "@/features/reports/components/satisfaction/CustomRangePicker";
import { lastDays } from "@/features/reports/lib/period";
import { humanizeEnum } from "@/lib/format";

/**
 * Stands for "no filter" in a select, whose value cannot be null. The leading
 * space keeps it apart from any value a link or the API can hold.
 */
const ALL = " all";

/** The API's values, and the chosen one even when the API does not list it. */
const optionsOf = (
    all: string,
    values: readonly string[],
    chosen: string,
    label: (value: string) => string,
) => [
    { value: ALL, label: all },
    ...[...new Set(chosen ? [...values, chosen] : values)].map(value => ({
        value,
        label: label(value),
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
const orBlank = (value: string) => (value === ALL ? "" : value);

/** The search box and the four filters above the log, and Reset. */
export function AuditFilterBar({
    search,
    onSearch,
    values,
    choices,
    actors,
    onChange,
    onReset,
    logIsEmpty,
}: {
    /** The text in the search box. */
    search: string;
    onSearch: (search: string) => void;
    values: AuditFilterValues;
    /** What the API lists. Missing until it has been read. */
    choices: AuditFilters | undefined;
    /** Null hides the actor filter. */
    actors: readonly ActorChoice[] | null;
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
            {/* Not in the Figma, so it takes a row of its own. */}
            <div className="w-full">
                <TableSearch
                    label="Search audit log"
                    placeholder="Search audit log"
                    value={search}
                    onChange={onSearch}
                />
            </div>
            <FilterSelect
                label="Event Types"
                value={values.event || ALL}
                options={optionsOf(
                    "All event types",
                    choices?.events ?? [],
                    values.event,
                    humanizeEnum,
                )}
                onChange={value => onChange({ event: orBlank(value) })}
                className={SELECT_CLASS}
            />
            {actors && (
                <FilterSelect
                    label="Actors"
                    value={values.actor ?? ALL}
                    options={[{ value: ALL, label: "All actors" }, ...actors]}
                    onChange={value => onChange({ actor: orNull(value) })}
                    className={SELECT_CLASS}
                />
            )}
            <FilterSelect
                label="Affected Entity"
                value={values.entity || ALL}
                options={optionsOf(
                    "All entity types",
                    choices?.entities ?? [],
                    values.entity,
                    entityTypeLabel,
                )}
                onChange={value => onChange({ entity: orBlank(value) })}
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
