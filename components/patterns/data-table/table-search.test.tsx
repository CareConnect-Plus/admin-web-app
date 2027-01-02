import * as React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TableSearch, useTableSearch, useUrlSearch } from "./table-search";

// covers: spec 0017 AC-12 and spec 0031 AC-17, the search box both lists share,
// and spec 0016 AC-3 and spec 0027 AC-2, a search kept in the URL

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

/** Stands in for the URL: `url` is what it holds. */
function UrlList({ start = "" }: { start?: string }) {
    const [url, setUrl] = React.useState(start);
    const { draft, onChange, clear } = useUrlSearch(url, next => {
        sent = [...sent, next];
        setUrl(next);
    });
    return (
        <>
            <TableSearch
                label="Search visits"
                placeholder="Search"
                value={draft}
                onChange={onChange}
            />
            <button onClick={() => setUrl("from a link")}>Link</button>
            <button onClick={clear}>Clear</button>
        </>
    );
}

describe("useUrlSearch", () => {
    it("starts with the search the URL holds", () => {
        render(<UrlList start="payout" />);
        expect(box()).toHaveValue("payout");
        wait(1000);
        expect(sent).toEqual([]);
    });

    it("writes once typing settles, and keeps what you type meanwhile", () => {
        render(<UrlList />);
        type("pay ");
        wait(299);
        expect(sent).toEqual([]);
        wait(1);
        expect(sent).toEqual(["pay"]);
        expect(box()).toHaveValue("pay ");
        type("pay out");
        wait(300);
        expect(sent).toEqual(["pay", "pay out"]);
    });

    it("writes an emptied box at once", () => {
        render(<UrlList start="payout" />);
        type("");
        expect(sent).toEqual([""]);
    });

    it("follows a URL that something else changed", () => {
        render(<UrlList start="payout" />);
        fireEvent.click(screen.getByText("Link"));
        expect(box()).toHaveValue("from a link");
    });

    it("drops a search still waiting when it is cleared", () => {
        render(<UrlList />);
        type("pay");
        fireEvent.click(screen.getByText("Clear"));
        wait(1000);
        expect(box()).toHaveValue("");
        expect(sent).toEqual([]);
    });

    it("keeps a letter typed just as the last search is written", () => {
        render(<UrlList />);
        type("pay");
        act(() => {
            vi.advanceTimersByTime(300);
            type("payo");
        });
        expect(box()).toHaveValue("payo");
        wait(300);
        expect(sent).toEqual(["pay", "payo"]);
    });

    it("drops a search still waiting when the URL changes", () => {
        render(<UrlList />);
        type("pay");
        fireEvent.click(screen.getByText("Link"));
        wait(1000);
        expect(box()).toHaveValue("from a link");
        expect(sent).toEqual([]);
    });
});

describe("TableSearch", () => {
    it("takes at most 100 characters, and stays out of autofill", () => {
        render(<List page={1} />);
        expect(box()).toHaveAttribute("maxlength", "100");
        expect(box()).toHaveAttribute("autocomplete", "off");
    });
});
