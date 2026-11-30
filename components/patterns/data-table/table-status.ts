export type TableStatus = "pending" | "fetching" | "success" | "error";

type QueryLike = {
    data: unknown;
    isPending: boolean;
    isFetching: boolean;
    isError: boolean;
};

/**
 * Maps a React Query result to the DataTable status:
 * - first load, or a Retry after a failed first load → "pending" (skeletons)
 * - a failed load → "error" (the inline error panel)
 * - a later fetch (page, sort, filter change; use keepPreviousData) → "fetching"
 * - otherwise → "success"
 */
export function toTableStatus(query: QueryLike): TableStatus {
    if (query.isFetching && query.data === undefined) return "pending";
    if (query.isError) return "error";
    if (query.isPending) return "pending";
    if (query.isFetching) return "fetching";
    return "success";
}
