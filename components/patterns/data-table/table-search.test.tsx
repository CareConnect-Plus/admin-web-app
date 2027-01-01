import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TableSearch, useTableSearch } from "./table-search";

// covers: spec 0017 AC-12 and spec 0031 AC-17, the search box both lists share

const setPage = vi.fn();
/** Every search a list would have sent, in order. */
let sent: string[] = [];

function List({ page }: { page: number }) {
    const { draft, search, onChange, clear } = useTableSearch({
        page,
        setPage,
    });
    return (
        <>
            <TableSearch
                label="Search visits"
                placeholder="Search by carer"
                value={draft}
                onChange={onChange}
            />
            <button onClick={clear}>Clear</button>
            <Sent search={search} />
        </>
    );
}
function Sent({ search }: { search: string }) {
    if (sent.at(-1) !== search) sent = [...sent, search];
    return null;
}

const box = () => screen.getByRole("searchbox", { name: "Search visits" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
    vi.useFakeTimers();
    setPage.mockClear();
    sent = [];
});
afterEach(() => void vi.useRealTimers());

describe("useTableSearch", () => {
    it("sends one search, 300 ms after typing stops", () => {
        render(<List page={1} />);
        type("s");
        wait(200);
        type("sa");
        wait(299);
        expect(sent).toEqual([""]);
        wait(1);
        expect(sent).toEqual(["", "sa"]);
    });

    it("leaves spaces at the ends out of the search, but not out of the box", () => {
        render(<List page={1} />);
        type("  sarah eze ");
        wait(300);
        expect(sent.at(-1)).toBe("sarah eze");
        expect(box()).toHaveValue("  sarah eze ");
    });

    it("sends nothing for spaces alone", () => {
        render(<List page={1} />);
        type("   ");
        wait(300);
        expect(sent).toEqual([""]);
    });

    it("goes back to page 1 while typing, only from a later page", () => {
        const { rerender } = render(<List page={1} />);
        type("s");
        expect(setPage).not.toHaveBeenCalled();

        rerender(<List page={3} />);
        type("sa");
        expect(setPage).toHaveBeenCalledExactlyOnceWith(1);
    });

    it.each([
        ["emptying the box", () => type("")],
        ["clear", () => fireEvent.click(screen.getByText("Clear"))],
    ])("drops the search at once on %s", (_, empty) => {
        render(<List page={1} />);
        type("sarah");
        wait(300);
        empty();
        expect(sent.at(-1)).toBe("");
        expect(box()).toHaveValue("");
    });
});

describe("TableSearch", () => {
    it("takes at most 100 characters, and stays out of autofill", () => {
        render(<List page={1} />);
        expect(box()).toHaveAttribute("maxlength", "100");
        expect(box()).toHaveAttribute("autocomplete", "off");
    });
});
