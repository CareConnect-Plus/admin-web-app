"use client";

import { useQuery } from "@tanstack/react-query";

import type { StaffTypeRef } from "@/features/finance/types";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";

/** The staff types to choose from, and always the saved ones by saved name. */
export function useStaffTypeChoices(saved: readonly StaffTypeRef[] = []) {
    const types = useQuery(pickersQueries.options("staff-types"));
    const active = types.data ?? [];
    const options = [
        ...active,
        ...saved.filter(({ id }) => !active.some(type => type.id === id)),
    ].map(({ id, name }) => ({ value: id, label: name }));
    return {
        options,
        isPending: types.isPending,
        hint: types.isError
            ? "We could not load the staff types. Reload the page to try again."
            : types.isSuccess && options.length === 0
              ? "There are no active staff types yet. Add one first."
              : undefined,
    };
}
