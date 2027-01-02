"use client";

import * as React from "react";

import type { ChatMessage } from "@/features/communication/types";

/** Closer to the end than this, in pixels, counts as reading the newest. */
const NEAR_END = 24;

const itemOf = (region: HTMLElement, id: string) =>
    [...region.querySelectorAll<HTMLElement>("[data-message]")].find(
        item => item.dataset.message === id,
    );

/**
 * Keeps the messages you are reading where they are, whether older ones load
 * above or new ones arrive below (spec 0016 AC-11, AC-12). It starts at the
 * newest message, and follows it while you are at the end or after you send one
 * (`followRef`). Call `remember` when the region scrolls.
 */
export function useKeepPlace(
    /** Newest first. */
    messages: readonly ChatMessage[],
    followRef: React.RefObject<boolean>,
) {
    const regionRef = React.useRef<HTMLDivElement>(null);
    /** A loaded message and how far down it was, to notice when it moves. */
    const placeRef = React.useRef<{
        id: string;
        offset: number;
        atEnd: boolean;
    }>(null);
    const newestRef = React.useRef<string>(undefined);
    const newestId = messages[0]?.id;
    const oldestId = messages.at(-1)?.id;

    const remember = () => {
        const region = regionRef.current;
        const oldest = region && oldestId && itemOf(region, oldestId);
        if (!oldest) return;
        const { scrollTop, scrollHeight, clientHeight } = region;
        placeRef.current = {
            id: oldestId,
            offset: oldest.offsetTop,
            atEnd: scrollHeight - scrollTop - clientHeight < NEAR_END,
        };
    };

    const settle = React.useEffectEvent(() => {
        const region = regionRef.current;
        if (!region) return;
        const place = placeRef.current;
        const follow = followRef.current && newestId !== newestRef.current;
        if (!place || place.atEnd || follow) {
            region.scrollTop = region.scrollHeight;
        } else {
            const offset = itemOf(region, place.id)?.offsetTop ?? place.offset;
            region.scrollTop += offset - place.offset;
        }
        if (follow) followRef.current = false;
        newestRef.current = newestId;
        remember();
    });
    React.useLayoutEffect(() => settle(), [newestId, oldestId]);

    return { regionRef, remember };
}
