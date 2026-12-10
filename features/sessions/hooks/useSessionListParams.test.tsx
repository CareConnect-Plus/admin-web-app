import { act, renderHook, waitFor } from "@testing-library/react";
import {
    withNuqsTestingAdapter,
    type UrlUpdateEvent,
} from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";

import {
    SESSION_SEARCH_MAX,
    useSessionListParams,
} from "@/features/sessions/hooks/useSessionListParams";

// covers: spec 0008 AC-2 (tab to status, page reset), AC-5 (search key `q`,
// trimmed, 100 characters, not a filter, page reset), AC-6 (ended status
// filter and its tab rules, one URL update each), AC-7 (page in the URL),
// AC-8 (Clear filters returns to All)

function setup(search = "") {
    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
    const view = renderHook(() => useSessionListParams(), {
        wrapper: withNuqsTestingAdapter({
            searchParams: search,
            onUrlUpdate,
            hasMemory: true,
        }),
    });
    const lastUrl = () => onUrlUpdate.mock.calls.at(-1)?.[0];
    return { ...view, onUrlUpdate, lastUrl };
}

describe("useSessionListParams: reading the URL", () => {
    it("opens on All, sending ALL, with nothing active", () => {
        const { result } = setup();

        expect(result.current).toMatchObject({
            tab: "all",
            status: "ALL",
            search: "",
            searchText: "",
            page: 1,
            activeFilterCount: 0,
            hasActiveFilters: false,
        });
    });

    it.each([
        ["?tab=active", "active", "ACTIVE"],
        ["?tab=inactive", "inactive", "ENDED"],
    ])("reads %s as the %s tab, sending %s (AC-2)", (url, tab, status) => {
        const { result } = setup(url);

        expect(result.current.tab).toBe(tab);
        expect(result.current.status).toBe(status);
    });

    it("sends the ended status filter instead of the tab's value (AC-6)", () => {
        const { result } = setup("?tab=inactive&endedStatus=EXPIRED");

        expect(result.current.status).toBe("EXPIRED");
        expect(result.current.activeFilterCount).toBe(1);
    });

    it("reads a non Inactive tab with the filter as Inactive and rewrites the URL (AC-6)", async () => {
        const { result, lastUrl } = setup("?tab=all&endedStatus=EXPIRED");

        expect(result.current.tab).toBe("inactive");
        expect(result.current.status).toBe("EXPIRED");
        await waitFor(() =>
            expect(lastUrl()?.searchParams.get("tab")).toBe("inactive"),
        );
        expect(lastUrl()?.searchParams.get("endedStatus")).toBe("EXPIRED");
    });

    it("ignores an ended status it does not know", () => {
        const { result } = setup("?endedStatus=ACTIVE");

        expect(result.current.status).toBe("ALL");
        expect(result.current.activeFilterCount).toBe(0);
    });

    it("never counts the search or the tab as a filter (AC-5, AC-6)", () => {
        const { result } = setup("?tab=active&q=sequoia");

        expect(result.current.activeFilterCount).toBe(0);
        expect(result.current.hasActiveFilters).toBe(true);
    });
});

describe("useSessionListParams: tabs (AC-2, AC-6)", () => {
    it("moves to a tab and back to page 1", async () => {
        const { result, lastUrl } = setup("?page=3");

        await act(() => result.current.setTab("active"));

        expect(lastUrl()?.searchParams.get("tab")).toBe("active");
        expect(lastUrl()?.searchParams.has("page")).toBe(false);
        expect(result.current.status).toBe("ACTIVE");
    });

    it.each(["all", "active"] as const)(
        "clears the ended status when %s is chosen, in one URL update",
        async tab => {
            const { result, onUrlUpdate, lastUrl } = setup(
                "?tab=inactive&endedStatus=EXPIRED",
            );
            onUrlUpdate.mockClear();

            await act(() => result.current.setTab(tab));

            expect(onUrlUpdate).toHaveBeenCalledTimes(1);
            expect(lastUrl()?.searchParams.has("endedStatus")).toBe(false);
            expect(result.current.tab).toBe(tab);
            expect(result.current.activeFilterCount).toBe(0);
        },
    );

    it("keeps the ended status when Inactive is chosen again", async () => {
        const { result } = setup("?tab=inactive&endedStatus=REVOKED");

        await act(() => result.current.setTab("inactive"));

        expect(result.current.status).toBe("REVOKED");
    });
});

describe("useSessionListParams: the Ended status filter (AC-6)", () => {
    it("applying a status from All also moves to Inactive, in one URL update", async () => {
        const { result, onUrlUpdate, lastUrl } = setup("?page=2");
        onUrlUpdate.mockClear();

        await act(() => result.current.setFilters({ endedStatus: "EXPIRED" }));

        expect(onUrlUpdate).toHaveBeenCalledTimes(1);
        expect(lastUrl()?.searchParams.get("tab")).toBe("inactive");
        expect(lastUrl()?.searchParams.get("endedStatus")).toBe("EXPIRED");
        expect(lastUrl()?.searchParams.has("page")).toBe(false);
        expect(result.current.status).toBe("EXPIRED");
        expect(result.current.activeFilterCount).toBe(1);
    });

    it("Reset removes the status and stays on Inactive, sending ENDED", async () => {
        const { result } = setup("?tab=inactive&endedStatus=EXPIRED");

        await act(() => result.current.setFilters({ endedStatus: null }));

        expect(result.current.tab).toBe("inactive");
        expect(result.current.status).toBe("ENDED");
        expect(result.current.activeFilterCount).toBe(0);
    });

    it("Reset on Active stays on Active", async () => {
        const { result } = setup("?tab=active");

        await act(() => result.current.setFilters({ endedStatus: null }));

        expect(result.current.tab).toBe("active");
    });
});

describe("useSessionListParams: search (AC-5)", () => {
    it("keeps the text as typed in q, sends it trimmed, and resets the page", async () => {
        const { result, lastUrl } = setup("?page=3");

        await act(() => result.current.setSearch(" sequoia "));

        expect(lastUrl()?.searchParams.get("q")).toBe(" sequoia ");
        expect(lastUrl()?.searchParams.has("page")).toBe(false);
        expect(result.current.search).toBe(" sequoia ");
        expect(result.current.searchText).toBe("sequoia");
    });

    it("removes q when the text is only spaces, so no search is sent", async () => {
        const { result, lastUrl } = setup("?q=old");

        await act(() => result.current.setSearch("    "));

        expect(lastUrl()?.searchParams.has("q")).toBe(false);
        expect(result.current.searchText).toBe("");
    });

    it("stops at 100 characters", async () => {
        const { result } = setup();

        await act(() => result.current.setSearch("a".repeat(150)));

        expect(SESSION_SEARCH_MAX).toBe(100);
        expect(result.current.search).toHaveLength(100);
    });

    it("leaves the Filters count alone", async () => {
        const { result } = setup();

        await act(() => result.current.setSearch("sequoia"));

        expect(result.current.activeFilterCount).toBe(0);
        expect(result.current.hasActiveFilters).toBe(true);
    });
});

describe("useSessionListParams: clearAll (AC-8)", () => {
    it("returns to All with no search and no filter", async () => {
        const { result, lastUrl } = setup(
            "?tab=inactive&endedStatus=EXPIRED&q=zzzz&page=2",
        );

        await act(() => result.current.clearAll());

        await waitFor(() => expect(lastUrl()?.queryString).toBe(""));
        expect(result.current).toMatchObject({
            tab: "all",
            status: "ALL",
            search: "",
            page: 1,
            hasActiveFilters: false,
        });
    });
});

describe("useSessionListParams: paging (AC-7)", () => {
    it("reads the 1 based page from the URL", () => {
        const { result } = setup("?page=2");

        expect(result.current.page).toBe(2);
    });

    it("clamps a page past the end", async () => {
        const { result, lastUrl } = setup("?page=99");

        act(() => result.current.clampPage(3));

        await waitFor(() =>
            expect(lastUrl()?.searchParams.get("page")).toBe("3"),
        );
    });
});
