import { act, renderHook, waitFor } from "@testing-library/react";
import {
    withNuqsTestingAdapter,
    type UrlUpdateEvent,
} from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";

import { tableFilter } from "./table-filters";
import { useTableParams } from "./use-table-params";

// covers: AC-12 (viewKey), AC-13 (clamp), AC-14 (URL state), AC-15 (tab and filter counts), AC-16 (no results vs empty)

const filters = {
    role: tableFilter.oneOf(["admin", "viewer"]),
    status: tableFilter.manyOf(["new", "open", "closed"]),
    created: tableFilter.isoDateRange(),
};

const config = {
    tabs: ["all", "active", "inactive"] as const,
    sortableFields: ["name", "lastActivity"],
    defaultSort: { field: "name", direction: "asc" as const },
    filters,
};

function setup(
    search = "",
    overrides: Partial<typeof config> & { prefix?: string } = {},
) {
    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
    const view = renderHook(() => useTableParams({ ...config, ...overrides }), {
        wrapper: withNuqsTestingAdapter({
            searchParams: search,
            onUrlUpdate,
            hasMemory: true,
        }),
    });
    const lastUrl = () => onUrlUpdate.mock.calls.at(-1)?.[0];
    return { ...view, onUrlUpdate, lastUrl };
}

describe("useTableParams: reading the URL", () => {
    it("uses defaults when the URL is empty", () => {
        const { result } = setup();
        expect(result.current.page).toBe(1);
        expect(result.current.sort).toEqual({
            field: "name",
            direction: "asc",
        });
        expect(result.current.tab).toBe("all");
        expect(result.current.filters).toEqual({
            role: null,
            status: [],
            created: null,
        });
        expect(result.current.activeFilterCount).toBe(0);
        expect(result.current.hasActiveFilters).toBe(false);
    });

    it("falls back to page 1 and the default sort for junk params", () => {
        const { result } = setup("?page=abc&sort=password.asc");
        expect(result.current.page).toBe(1);
        expect(result.current.sort).toEqual({
            field: "name",
            direction: "asc",
        });
    });

    it.each(["0", "-2", "1.5", "2e3"])("treats page=%s as page 1", page => {
        const { result } = setup(`?page=${page}`);
        expect(result.current.page).toBe(1);
    });

    it("reads a sortable field and direction, split on the last dot", () => {
        const { result } = setup("?sort=lastActivity.desc");
        expect(result.current.sort).toEqual({
            field: "lastActivity",
            direction: "desc",
        });
    });

    it("ignores a sort on a field that is not sortable", () => {
        const { result } = setup("?sort=email.asc");
        expect(result.current.sort).toEqual({
            field: "name",
            direction: "asc",
        });
    });

    it("ignores an unknown tab", () => {
        const { result } = setup("?tab=deleted");
        expect(result.current.tab).toBe("all");
    });

    it("counts a multi select and a date range as one filter each", () => {
        const { result } = setup(
            "?status=new,open,closed&created=2026-11-01_2026-11-30",
        );
        expect(result.current.activeFilterCount).toBe(2);
        expect(result.current.filters.created).toEqual({
            from: "2026-11-01",
            to: "2026-11-30",
        });
    });

    it("treats a non default tab alone as active filtering (no results, not empty)", () => {
        const { result } = setup("?tab=active");
        expect(result.current.activeFilterCount).toBe(0);
        expect(result.current.hasActiveFilters).toBe(true);
    });

    it("reads prefixed keys when a prefix is set", () => {
        const { result } = setup("?users_page=3&users_role=admin&page=9", {
            prefix: "users",
        });
        expect(result.current.page).toBe(3);
        expect(result.current.filters.role).toBe("admin");
    });
});

describe("useTableParams: writing the URL", () => {
    it("writes the page with history replace, and drops page=1", async () => {
        const { result, lastUrl } = setup();
        await act(() => result.current.setPage(2));
        expect(lastUrl()?.queryString).toBe("?page=2");
        expect(lastUrl()?.options.history).toBe("replace");

        await act(() => result.current.setPage(1));
        expect(lastUrl()?.searchParams.has("page")).toBe(false);
    });

    it("resets the page in the same update when the tab changes", async () => {
        const { result, onUrlUpdate, lastUrl } = setup("?page=3");
        onUrlUpdate.mockClear();
        await act(() => result.current.setTab("active"));
        expect(onUrlUpdate).toHaveBeenCalledTimes(1);
        expect(lastUrl()?.queryString).toBe("?tab=active");
    });

    it("resets the page when the sort changes, and null returns to the default", async () => {
        const { result, lastUrl } = setup("?page=3");
        await act(() =>
            result.current.setSort({
                field: "lastActivity",
                direction: "desc",
            }),
        );
        expect(lastUrl()?.queryString).toBe("?sort=lastActivity.desc");

        await act(() => result.current.setSort(null));
        expect(lastUrl()?.searchParams.has("sort")).toBe(false);
    });

    it("writes filters, resets the page, and removes filters set back to off", async () => {
        const { result, lastUrl } = setup("?page=2");
        await act(() =>
            result.current.setFilters({
                role: "admin",
                created: { from: "2026-11-01", to: "2026-11-30" },
            }),
        );
        const params = lastUrl()!.searchParams;
        expect(params.get("role")).toBe("admin");
        expect(params.get("created")).toBe("2026-11-01_2026-11-30");
        expect(params.has("page")).toBe(false);

        await act(() => result.current.setFilters({ role: null }));
        expect(lastUrl()!.searchParams.has("role")).toBe(false);
        expect(lastUrl()!.searchParams.get("created")).toBe(
            "2026-11-01_2026-11-30",
        );
    });

    it("clears an empty multi select instead of writing an empty param", async () => {
        const { result, lastUrl } = setup("?status=new");
        await act(() => result.current.setFilters({ status: [] }));
        expect(lastUrl()!.searchParams.has("status")).toBe(false);
    });

    it("resetFilters clears filters but keeps the tab", async () => {
        const { result, lastUrl } = setup(
            "?tab=active&role=admin&status=new&page=2",
        );
        await act(() => result.current.resetFilters());
        expect(lastUrl()?.queryString).toBe("?tab=active");
    });

    it("clearAll clears filters and the tab in one URL change", async () => {
        const { result, onUrlUpdate, lastUrl } = setup(
            "?tab=active&role=admin&page=2",
        );
        onUrlUpdate.mockClear();
        await act(() => result.current.clearAll());
        expect(onUrlUpdate).toHaveBeenCalledTimes(1);
        expect(lastUrl()?.queryString).toBe("");
    });

    it("setView writes a tab and a filter in one URL change, resetting the page", async () => {
        const { result, onUrlUpdate, lastUrl } = setup("?page=3");
        onUrlUpdate.mockClear();
        await act(() =>
            result.current.setView({
                tab: "inactive",
                filters: { role: "admin" },
            }),
        );
        expect(onUrlUpdate).toHaveBeenCalledTimes(1);
        expect(lastUrl()?.queryString).toBe("?role=admin&tab=inactive");
    });

    it("setView can clear a filter while changing the tab", async () => {
        const { result, lastUrl } = setup("?tab=inactive&role=admin");
        await act(() =>
            result.current.setView({ tab: "all", filters: { role: null } }),
        );
        expect(lastUrl()?.queryString).toBe("");
    });

    it("writes prefixed keys when a prefix is set", async () => {
        const { result, lastUrl } = setup("", { prefix: "users" });
        await act(() => result.current.setFilters({ role: "viewer" }));
        expect(lastUrl()?.queryString).toBe("?users_role=viewer");
    });
});

describe("useTableParams: clampPage", () => {
    it("replaces a page beyond the last one", async () => {
        const { result, lastUrl } = setup("?page=999");
        act(() => result.current.clampPage(4));
        await waitFor(() => expect(lastUrl()?.queryString).toBe("?page=4"));
        expect(lastUrl()?.options.history).toBe("replace");
        expect(result.current.page).toBe(4);
    });

    it("clamps to page 1 (no param) when there are no pages", async () => {
        const { result, lastUrl } = setup("?page=3");
        act(() => result.current.clampPage(0));
        await waitFor(() =>
            expect(lastUrl()?.searchParams.has("page")).toBe(false),
        );
        expect(result.current.page).toBe(1);
    });

    it("leaves a valid page alone", async () => {
        const { result, onUrlUpdate } = setup("?page=2");
        onUrlUpdate.mockClear();
        act(() => result.current.clampPage(4));
        await new Promise(resolve => setTimeout(resolve, 100));
        expect(onUrlUpdate).not.toHaveBeenCalled();
    });
});

describe("useTableParams: viewKey", () => {
    it("changes when the tab or a filter changes, not when the page does", async () => {
        const { result } = setup();
        const initial = result.current.viewKey;

        await act(() => result.current.setPage(2));
        expect(result.current.viewKey).toBe(initial);

        await act(() => result.current.setFilters({ role: "admin" }));
        const afterFilter = result.current.viewKey;
        expect(afterFilter).not.toBe(initial);

        await act(() => result.current.setTab("inactive"));
        expect(result.current.viewKey).not.toBe(afterFilter);
    });
});
