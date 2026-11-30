"use client";

import * as React from "react";

import {
    Combobox,
    ComboboxClear,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxInputGroup,
    ComboboxItem,
    ComboboxList,
    ComboboxMessage,
    ComboboxStatus,
    ComboboxTrigger,
} from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";

import { FieldShell } from "./field-shell";
import type { SelectOption } from "./select-field";
import { visibleError, type HelperFieldProps } from "./types";

const DEBOUNCE_MS = 300;
const MIN_QUERY = 2;

type LoadOptions = (
    query: string,
    signal: AbortSignal,
) => Promise<SelectOption[]>;

type ComboboxFieldProps = HelperFieldProps<string | null> & {
    placeholder?: string;
    disabled?: boolean;
    /**
     * When the value is set before any search (an edit form), the option it
     * points at, so its label shows. Static `options` find it themselves.
     */
    selectedOption?: SelectOption;
} & (
        | { options: readonly SelectOption[]; loadOptions?: never }
        | { loadOptions: LoadOptions; options?: never }
    );

type SearchState =
    | { kind: "idle" }
    | { kind: "loading" }
    | { kind: "done"; results: SelectOption[] }
    | { kind: "error" };

/**
 * A searchable select wired to Formik. The value is the option's `value`.
 *
 * Static: pass `options`; typing filters them by label.
 * Async: pass `loadOptions(query, signal)`; it runs 300ms after typing stops,
 * once the query has 2 or more characters, and earlier requests are aborted.
 * The selected option's label stays put while the options change.
 */
function ComboboxField({
    field,
    meta,
    helpers,
    label,
    hint,
    required,
    className,
    placeholder = "Search",
    disabled,
    selectedOption,
    options,
    loadOptions,
}: ComboboxFieldProps) {
    const error = visibleError(meta);
    const isAsync = Boolean(loadOptions);

    const [picked, setPicked] = React.useState<SelectOption | null>(null);
    const [query, setQuery] = React.useState("");
    const [search, setSearch] = React.useState<SearchState>({ kind: "idle" });

    const timerRef = React.useRef<number | undefined>(undefined);
    const abortRef = React.useRef<AbortController | null>(null);

    React.useEffect(
        () => () => {
            window.clearTimeout(timerRef.current);
            abortRef.current?.abort();
        },
        [],
    );

    // The selected option follows the Formik value (a reset clears it).
    const value = field.value || null;
    let selected: SelectOption | null = null;
    if (value !== null) {
        selected = (picked?.value === value ? picked : undefined) ??
            options?.find(option => option.value === value) ??
            (selectedOption?.value === value ? selectedOption : undefined) ?? {
                value,
                label: value,
            };
    }

    const items = React.useMemo(() => {
        if (!isAsync) return options ?? [];
        const results = search.kind === "done" ? search.results : [];
        if (!selected || results.some(item => item.value === selected.value))
            return results;
        return [...results, selected];
    }, [isAsync, options, search, selected]);

    const runSearch = (text: string) => {
        window.clearTimeout(timerRef.current);
        abortRef.current?.abort();
        const trimmed = text.trim();
        if (!loadOptions || trimmed.length < MIN_QUERY) {
            setSearch({ kind: "idle" });
            return;
        }
        setSearch({ kind: "loading" });
        timerRef.current = window.setTimeout(() => {
            const controller = new AbortController();
            abortRef.current = controller;
            loadOptions(trimmed, controller.signal).then(
                results => {
                    if (!controller.signal.aborted)
                        setSearch({ kind: "done", results });
                },
                () => {
                    if (!controller.signal.aborted)
                        setSearch({ kind: "error" });
                },
            );
        }, DEBOUNCE_MS);
    };

    const trimmed = query.trim();
    let status: React.ReactNode = null;
    if (isAsync) {
        if (search.kind === "loading") {
            status = (
                <>
                    <Spinner aria-hidden="true" className="size-4" />
                    Searching
                </>
            );
        } else if (search.kind === "error") {
            status = "Could not load options. Try again.";
        } else if (trimmed.length < MIN_QUERY && !selected) {
            status = `Type at least ${MIN_QUERY} characters to search`;
        } else if (search.kind === "done" && search.results.length === 0) {
            status = `No matches for "${trimmed}"`;
        }
    }

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
        >
            {a11y => (
                <Combobox<SelectOption>
                    items={items}
                    value={selected}
                    disabled={disabled}
                    filter={isAsync ? null : undefined}
                    itemToStringLabel={option => option.label}
                    isItemEqualToValue={(a, b) => a.value === b.value}
                    onValueChange={next => {
                        setPicked(next);
                        void helpers.setValue(next?.value ?? null);
                    }}
                    onInputValueChange={(text, details) => {
                        setQuery(text);
                        if (isAsync && details.reason !== "item-press")
                            runSearch(text);
                    }}
                    onOpenChange={open => {
                        if (!open) void helpers.setTouched(true);
                    }}
                >
                    <ComboboxInputGroup>
                        <ComboboxInput
                            {...a11y}
                            name={field.name}
                            placeholder={placeholder}
                            onBlur={() => void helpers.setTouched(true)}
                        />
                        {selected && !disabled && <ComboboxClear />}
                        <ComboboxTrigger />
                    </ComboboxInputGroup>
                    <ComboboxContent
                        aria-busy={search.kind === "loading" || undefined}
                    >
                        <ComboboxStatus>
                            {status ? (
                                <ComboboxMessage>{status}</ComboboxMessage>
                            ) : null}
                        </ComboboxStatus>
                        {!isAsync && (
                            <ComboboxEmpty>
                                <ComboboxMessage>No matches</ComboboxMessage>
                            </ComboboxEmpty>
                        )}
                        <ComboboxList>
                            {(option: SelectOption) => (
                                <ComboboxItem
                                    key={option.value}
                                    value={option}
                                    disabled={option.disabled}
                                >
                                    {option.label}
                                </ComboboxItem>
                            )}
                        </ComboboxList>
                    </ComboboxContent>
                </Combobox>
            )}
        </FieldShell>
    );
}

export { ComboboxField };
export type { ComboboxFieldProps, LoadOptions };
