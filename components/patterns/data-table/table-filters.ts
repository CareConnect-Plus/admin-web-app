import {
    createParser,
    parseAsArrayOf,
    parseAsIsoDate,
    parseAsStringLiteral,
} from "nuqs";

/*
 * The only filter parsers a table may use (spec 0001, useTableParams).
 * URL params hold ids, enum values and record dates only, never names,
 * emails, phone numbers, NIN, BVN or other personal data, because URLs end up
 * in history, logs and shared links. A free text search stays in component
 * state, unless the records it searches hold no personal data (role names and
 * descriptions, spec 0007): then `tableFilter.text()` may keep it in the URL.
 * Support tickets keep theirs in the URL too, as specs 0016 and 0027 decided.
 *
 * Each builder returns a TableFilter, so `useTableParams` cannot be handed an
 * arbitrary nuqs parser by accident.
 */

declare const brand: unique symbol;

export type TableFilter<Value> = {
    readonly [brand]: "TableFilter";
    /** A nuqs parser with its default already applied. */
    readonly parser: unknown;
    /** The value when the filter is off. */
    readonly defaultValue: Value;
    /**
     * True when the value differs from the default (counts once). Method
     * syntax on purpose, so any TableFilter fits the hook's filter map.
     */
    isActive(value: Value): boolean;
};

export type FilterValue<F> = F extends TableFilter<infer V> ? V : never;

/** Same shape as DateRangeField's value, so a range filter feeds it directly. */
export type DateRange = { from: string; to: string };

function make<Value>(
    parser: unknown,
    defaultValue: Value,
    isActive: (value: Value) => boolean,
) {
    return { parser, defaultValue, isActive } as TableFilter<Value>;
}

/** ISO calendar day, YYYY-MM-DD, as a string (no time zone shift). */
const isoDay = createParser({
    parse(query) {
        const date = parseAsIsoDate.parse(query);
        return date ? query.slice(0, 10) : null;
    },
    serialize(value: string) {
        return value;
    },
});

/** Two ISO days joined by "_": 2026-11-01_2026-11-30. `from` is never after `to`. */
const isoDayRange = createParser<DateRange>({
    parse(query) {
        const [from, to, ...rest] = query.split("_");
        if (rest.length > 0 || !from || !to) return null;
        const parsedFrom = isoDay.parse(from);
        const parsedTo = isoDay.parse(to);
        if (!parsedFrom || !parsedTo || parsedFrom > parsedTo) return null;
        return { from: parsedFrom, to: parsedTo };
    },
    serialize(value) {
        return `${value.from}_${value.to}`;
    },
    eq(a, b) {
        return a.from === b.from && a.to === b.to;
    },
});

/** Record ids: letters, digits, dash and underscore, up to 64 characters. */
const recordId = createParser({
    parse(query) {
        return /^[A-Za-z0-9_-]{1,64}$/.test(query) ? query : null;
    },
    serialize(value: string) {
        return value;
    },
});

/** Free text, trimmed, 1 to 100 characters. Blank reads as "off". */
const searchText = createParser({
    parse(query) {
        const text = query.trim().slice(0, 100);
        return text ? text : null;
    },
    serialize(value: string) {
        return value;
    },
});

export const tableFilter = {
    /** One value from a fixed list (an enum), or none. */
    oneOf<const T extends string>(values: readonly T[]) {
        return make<T | null>(
            parseAsStringLiteral(values),
            null,
            value => value !== null,
        );
    },
    /** Any number of values from a fixed list. Counts once however many are picked. */
    manyOf<const T extends string>(values: readonly T[]) {
        return make<T[]>(
            parseAsArrayOf(parseAsStringLiteral(values)).withDefault([]),
            [],
            value => value.length > 0,
        );
    },
    /** A record id, such as a facility or a reviewer. */
    id() {
        return make<string | null>(recordId, null, value => value !== null);
    },
    /** Any number of record ids, such as roles. Counts once. */
    ids() {
        return make<string[]>(
            parseAsArrayOf(recordId).withDefault([]),
            [],
            value => value.length > 0,
        );
    },
    /** One record date (created, updated, due). Never a date about a person. */
    isoDate() {
        return make<string | null>(isoDay, null, value => value !== null);
    },
    /**
     * A search over records that hold no personal data (role names, not
     * people). Never for names, emails or other personal data.
     */
    text() {
        return make<string>(
            searchText.withDefault(""),
            "",
            value => value.trim() !== "",
        );
    },
    /** A record date range in one param. Counts once. */
    isoDateRange() {
        return make<DateRange | null>(
            isoDayRange,
            null,
            value => value !== null,
        );
    },
};
