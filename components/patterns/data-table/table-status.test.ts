import { describe, expect, it } from "vitest";

import { toTableStatus } from "./table-status";

// covers: AC-16 (skeleton, fetching bar, error panel)

const base = {
    data: undefined,
    isPending: false,
    isFetching: false,
    isError: false,
};

describe("toTableStatus", () => {
    it("is pending on the first load", () => {
        expect(
            toTableStatus({ ...base, isPending: true, isFetching: true }),
        ).toBe("pending");
    });

    it("is pending on a Retry after a failed first load, even while isError", () => {
        expect(
            toTableStatus({ ...base, isError: true, isFetching: true }),
        ).toBe("pending");
    });

    it("is error after a failed load that is not refetching", () => {
        expect(toTableStatus({ ...base, isError: true })).toBe("error");
    });

    it("is fetching when previous rows exist and a new page loads", () => {
        expect(toTableStatus({ ...base, data: [1], isFetching: true })).toBe(
            "fetching",
        );
    });

    it("is success when data is settled", () => {
        expect(toTableStatus({ ...base, data: [] })).toBe("success");
    });

    it("is error, not fetching, when a refetch with old data has failed", () => {
        expect(toTableStatus({ ...base, data: [1], isError: true })).toBe(
            "error",
        );
    });
});
