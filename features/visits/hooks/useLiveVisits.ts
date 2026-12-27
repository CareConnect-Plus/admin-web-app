"use client";

import * as React from "react";

import { wait } from "@/features/clinical/components/ClinicalBits";
import {
    LIVE_VISITS_STUB,
    VISITS_NOW,
    type LiveVisit,
} from "@/features/visits/stubs/visits";

export const LIVE_REFRESH_SECONDS = 30;

/**
 * The visits in progress and when they were last fetched (spec 0017).
 *
 * STUB: only the clock moves. This becomes one query with
 * `refetchInterval: LIVE_REFRESH_SECONDS * 1000`, and `refresh` its refetch.
 */
export function useLiveVisits(visits: readonly LiveVisit[] = LIVE_VISITS_STUB) {
    const [updatedAt, setUpdatedAt] = React.useState(() =>
        Date.parse(VISITS_NOW),
    );
    const [isRefreshing, setIsRefreshing] = React.useState(false);
    const openedAt = React.useRef<number | null>(null);

    // STUB: the stub's "now", moved on by the time since the page opened.
    const advance = () => {
        const elapsed = Date.now() - (openedAt.current ?? Date.now());
        setUpdatedAt(Date.parse(VISITS_NOW) + elapsed);
    };
    const tick = React.useEffectEvent(advance);

    React.useEffect(() => {
        openedAt.current = Date.now();
        const id = setInterval(() => tick(), LIVE_REFRESH_SECONDS * 1000);
        return () => clearInterval(id);
    }, []);

    const refresh = async () => {
        setIsRefreshing(true);
        await wait(400); // STUB: becomes the refetch
        advance();
        setIsRefreshing(false);
    };

    return { visits, updatedAt, isRefreshing, refresh };
}
