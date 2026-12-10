import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useNow } from "@/hooks/useNow";

// covers: spec 0008 AC-9 (relative times move on a 30 second clock tick,
// even when the data did not change)

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T09:00:00Z"));
});

afterEach(() => {
    vi.useRealTimers();
});

describe("useNow", () => {
    it("starts at the current time", () => {
        const { result } = renderHook(() => useNow());

        expect(result.current).toBe(Date.parse("2026-12-10T09:00:00Z"));
    });

    it("moves on every 30 seconds by default, and not before", () => {
        const { result } = renderHook(() => useNow());

        act(() => vi.advanceTimersByTime(29_999));
        expect(result.current).toBe(Date.parse("2026-12-10T09:00:00Z"));

        act(() => vi.advanceTimersByTime(1));
        expect(result.current).toBe(Date.parse("2026-12-10T09:00:30Z"));
    });

    it("uses the interval it is given", () => {
        const { result } = renderHook(() => useNow(1_000));

        act(() => vi.advanceTimersByTime(1_000));

        expect(result.current).toBe(Date.parse("2026-12-10T09:00:01Z"));
    });

    it("stops its clock when unmounted", () => {
        const { unmount } = renderHook(() => useNow());

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});
