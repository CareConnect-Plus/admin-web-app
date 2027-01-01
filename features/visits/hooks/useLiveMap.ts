"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { visitsQueries } from "@/features/visits/api/visitsQueries";
import {
    concernsReceived,
    noticeClosed,
    selectConcerns,
} from "@/features/visits/reducer/liveMapSlice";
import type { MapPin } from "@/features/visits/types";
import { LIVE_MAP_TITLE, needsAttention } from "@/features/visits/visitLabels";
import { getLastActivityAt, markActivity } from "@/lib/activity";
import { isAccessDenied } from "@/lib/api/errors";
import { getIdleTimeoutMinutes } from "@/lib/api/session";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

const MINUTE_MS = 60_000;
/** How long a hidden map keeps refreshing after the last click or key. */
const HIDDEN_LIMIT_MINUTES = 30;
/** How long refreshing may fail before the map counts as out of date. */
const STALE_AFTER_MS = 2 * MINUTE_MS;
/** How often the page checks the clock for both of the limits above. */
const CHECK_EVERY_MS = 1000;

/**
 * The live map's data and everything that watches it (spec 0017): refreshing
 * while hidden (AC-15), liveness notices (AC-14) and how stale it is (AC-16).
 */
export function useLiveMap() {
    const dispatch = useAppDispatch();
    const { paused, since } = useHiddenPause();
    const query = useQuery(visitsQueries.liveMap({ paused }));
    const { data, error, dataUpdatedAt, refetch } = query;
    const isDenied = isAccessDenied(error);

    const resume = React.useEffectEvent(() => {
        if (!isDenied) void refetch({ cancelRefetch: false });
    });
    const wasPaused = React.useRef(false);
    React.useEffect(() => {
        if (wasPaused.current && !paused) resume();
        wasPaused.current = paused;
    }, [paused]);

    React.useEffect(() => {
        if (!data) return;
        dispatch(
            concernsReceived({
                visitIds: data.visits
                    .filter(needsAttention)
                    .map(visit => visit.visitId),
                at: dataUpdatedAt,
            }),
        );
    }, [data, dataUpdatedAt, dispatch]);

    const concerns = useAppSelector(selectConcerns);
    const notices = isDenied ? [] : openNotices(concerns, data?.visits ?? []);

    useTabTitle(
        [
            notices.length > 0 && `(${notices.length}) `,
            paused && !isDenied && "Paused · ",
            LIVE_MAP_TITLE,
        ]
            .filter(Boolean)
            .join(""),
    );

    return {
        query,
        isDenied,
        notices,
        closeNotice: (visitId: string) => dispatch(noticeClosed(visitId)),
        /** How old the visits are, once refreshing has failed for too long. */
        staleMinutes: useStaleMinutes(Boolean(error), dataUpdatedAt, since),
    };
}

/** The visits with an open notice, newest first. */
function openNotices(
    concerns: ReturnType<typeof selectConcerns>,
    visits: readonly MapPin[],
): MapPin[] {
    return concerns
        .filter(({ open }) => open)
        .flatMap(({ visitId, noticedAt }) => {
            const visit = visits.find(v => v.visitId === visitId);
            return visit && needsAttention(visit) ? [{ visit, noticedAt }] : [];
        })
        .sort(
            (a, b) =>
                b.noticedAt - a.noticedAt ||
                Date.parse(b.visit.livenessAt ?? "1970") -
                    Date.parse(a.visit.livenessAt ?? "1970"),
        )
        .map(({ visit }) => visit);
}

function hiddenTooLong() {
    if (document.visibilityState !== "hidden") return false;
    const limit = Math.min(
        HIDDEN_LIMIT_MINUTES,
        getIdleTimeoutMinutes() ?? HIDDEN_LIMIT_MINUTES,
    );
    return Date.now() - getLastActivityAt() >= limit * MINUTE_MS;
}

/**
 * Whether refreshing is paused because the tab is hidden and nobody has used
 * the portal for a while. `since` is when the page opened or this last changed.
 */
function useHiddenPause() {
    const [state, setState] = React.useState(() => ({
        paused: false,
        since: Date.now(),
    }));
    React.useEffect(() => {
        const check = () => {
            const paused = hiddenTooLong();
            const since = Date.now();
            setState(now => (now.paused === paused ? now : { paused, since }));
        };
        const onVisibility = () => {
            // Coming back to the map counts as using it.
            if (document.visibilityState === "visible") markActivity();
            check();
        };
        markActivity(); // So does opening it.
        const id = setInterval(check, CHECK_EVERY_MS);
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            clearInterval(id);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, []);
    return state;
}

function everySecond(onChange: () => void) {
    const id = setInterval(onChange, CHECK_EVERY_MS);
    return () => clearInterval(id);
}

/** The data's age in whole minutes, or null while it is not yet a worry. */
function useStaleMinutes(
    hasFailed: boolean,
    dataUpdatedAt: number,
    since: number,
) {
    return React.useSyncExternalStore(
        everySecond,
        () => {
            const now = Date.now();
            if (
                !hasFailed ||
                now - Math.max(dataUpdatedAt, since) < STALE_AFTER_MS
            )
                return null;
            return Math.floor((now - dataUpdatedAt) / MINUTE_MS);
        },
        () => null,
    );
}

/** Shows `title` on the browser tab, and the page's own title on leaving. */
function useTabTitle(title: string) {
    React.useEffect(() => {
        if (title === LIVE_MAP_TITLE) return;
        document.title = title;
        // Next.js can write the page's own title after this effect has run.
        // Only that one is replaced, never the title of a page being opened.
        const observer = new MutationObserver(() => {
            if (document.title === LIVE_MAP_TITLE) document.title = title;
        });
        observer.observe(document.head, {
            childList: true,
            subtree: true,
            characterData: true,
        });
        return () => {
            observer.disconnect();
            if (document.title === title) document.title = LIVE_MAP_TITLE;
        };
    }, [title]);
}
