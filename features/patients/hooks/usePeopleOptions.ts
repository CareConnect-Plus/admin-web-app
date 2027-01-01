"use client";

import { useQuery } from "@tanstack/react-query";

import { pickersQueries } from "@/features/pickers/api/pickersQueries";

type Someone = { id: string; name: string };

/**
 * Carers or supervisors to choose from. People already on the record stay in
 * the list even when they are no longer active, so saving never drops them.
 */
export function usePeopleOptions(
    kind: "carers" | "supervisors",
    current: readonly Someone[] = [],
) {
    const query = useQuery(pickersQueries.options(kind));
    const listed: Someone[] = query.data ?? [];
    const people = [
        ...listed,
        ...current.filter(person => !listed.some(p => p.id === person.id)),
    ];
    let hint: string | undefined;
    if (query.isError && !query.data)
        hint = `We could not load the ${kind}. Refresh the page to try again.`;
    else if (query.data && people.length === 0)
        hint = `There are no active ${kind} yet.`;
    return { people, hint };
}
