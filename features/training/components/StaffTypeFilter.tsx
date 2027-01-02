"use client";

import type { FormikProps } from "formik";

import { SelectField } from "@/components/form/select-field";
import {
    FiltersPopover,
    tableFilter,
    type TableParams,
} from "@/components/patterns/data-table";
import { useStaffTypes } from "@/features/training/hooks/useStaffTypes";

/** One staff type, which is all the API can filter by. */
export const STAFF_FILTERS = { staff: tableFilter.id() };

const ALL = "ALL";

/** The Filters button of both training lists: one staff type, or all. */
export function StaffTypeFilter({
    params,
    title,
}: {
    params: TableParams<typeof STAFF_FILTERS>;
    title: string;
}) {
    return (
        <FiltersPopover
            values={params.filters}
            defaults={params.defaultFilters}
            activeCount={params.activeFilterCount}
            onApply={params.setFilters}
            title={title}
        >
            {formik => <StaffTypeSelect formik={formik} />}
        </FiltersPopover>
    );
}

function StaffTypeSelect({
    formik,
}: {
    formik: FormikProps<{ staff: string | null }>;
}) {
    const { query, options } = useStaffTypes();
    const field = formik.getFieldProps<string | null>("staff");
    const helpers = formik.getFieldHelpers<string | null>("staff");
    const unknown =
        field.value && !options.some(({ value }) => value === field.value)
            ? [{ value: field.value, label: "Another staff type" }]
            : [];
    return (
        <SelectField
            label="Staff type"
            hint={
                query.isError
                    ? "We could not load the staff types. Close this and try again."
                    : query.isPending
                      ? "Loading staff types"
                      : undefined
            }
            options={[
                { value: ALL, label: "All staff types" },
                ...options,
                ...unknown,
            ]}
            field={{ ...field, value: field.value ?? ALL }}
            meta={formik.getFieldMeta<string | null>("staff")}
            helpers={{
                ...helpers,
                // All is null in the form, so it is never sent.
                setValue: next => helpers.setValue(next === ALL ? null : next),
            }}
        />
    );
}
