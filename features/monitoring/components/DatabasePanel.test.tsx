import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DatabasePool } from "@/features/monitoring/types";

import { DatabasePanel } from "./DatabasePanel";

// covers: spec 0024 AC-5, one connection pool

const POOL: DatabasePool = {
    active: 3,
    idle: 2,
    waiting: 0,
    max: 10,
    status: "HEALTHY",
};

const renderPool = (change: Partial<DatabasePool> = {}) =>
    render(<DatabasePanel pool={{ ...POOL, ...change }} />);

describe("DatabasePanel", () => {
    it("counts active and idle connections as in use", () => {
        renderPool();

        expect(screen.getByText("50%")).toBeInTheDocument();
        expect(screen.getByText("5 / 10")).toBeInTheDocument();
        expect(
            screen
                .getAllByRole("term")
                .map(term => [
                    term.textContent,
                    term.nextElementSibling!.textContent,
                ]),
        ).toEqual([
            ["Active:", "3"],
            ["Idle:", "2"],
            ["Waiting:", "0"],
        ]);
    });

    it("takes its status from the server, however full the pool is", () => {
        const { unmount } = renderPool({ active: 10, idle: 0 });
        expect(screen.getByText("Healthy")).toBeInTheDocument();
        unmount();

        renderPool({ active: 1, idle: 0, status: "BUSY" });
        expect(screen.getByText("Critical")).toBeInTheDocument();
    });

    it("never reads as more than full", () => {
        renderPool({ active: 11, idle: 1 });
        expect(screen.getByText("100%")).toBeInTheDocument();
        expect(screen.getByText("12 / 10")).toBeInTheDocument();
    });

    it("gives a dash, not a broken number, for a pool with no size", () => {
        renderPool({ active: 0, idle: 0, max: 0 });
        expect(screen.getAllByText("Not available")).toHaveLength(1);
        expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
    });

    it("gives dashes and no status without a pool", () => {
        render(<DatabasePanel pool={null} />);
        expect(screen.getAllByText("Not available")).toHaveLength(5);
        expect(screen.queryByText(/Healthy|Critical/)).not.toBeInTheDocument();
    });
});
