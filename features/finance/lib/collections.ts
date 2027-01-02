import type { Collection } from "@/features/finance/types";

/** Newest first: by when its period starts, then by its last attempt. */
export const newestCollections = (collections: readonly Collection[]) =>
    collections.toSorted(
        (a, b) =>
            (b.periodStart ?? "").localeCompare(a.periodStart ?? "") ||
            (b.attemptedAt ?? "").localeCompare(a.attemptedAt ?? ""),
    );
