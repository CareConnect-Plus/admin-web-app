"use client";

import { useQuery } from "@tanstack/react-query";

import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import type { StaffTypeRef } from "@/features/training/types";

/** The active staff types, and always the saved ones, which may be inactive. */
export function useStaffTypes(saved: readonly StaffTypeRef[] = []) {
    const query = useQuery(pickersQueries.options("staff-types"));
    const active = query.data ?? [];
    const options = [
        ...active,
        ...saved.filter(({ id }) => !active.some(type => type.id === id)),
    ].map(({ id, name }) => ({ value: id, label: name }));
    return {
        query,
        options,
        nameOf: (id: string) =>
            options.find(({ value }) => value === id)?.label ?? "staff type",
    };
}
