import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ReportTable, type ReportColumn } from "./report-table";

// covers: the table under each report (specs 0010 and 0014 AC-6, AC-9): its own
// pages, or the pages a server sends

const COLUMNS: ReportColumn<string>[] = [
    { id: "name", header: "Name", cell: name => name },
];
const NAMES = ["Ada", "Bola", "Chidi", "Dayo", "Efe", "Femi", "Gozie"];
const shown = () =>
    within(screen.getByRole("table", { name: "Carers" }))
        .getAllByRole("row")
        .slice(1)
        .map(row => row.textContent);
const common = {
    title: "Carers",
    columns: COLUMNS,
    getRowId: (name: string) => name,
};

describe("ReportTable", () => {
    it("pages its own rows 5 at a time", async () => {
        const user = userEvent.setup();
        render(<ReportTable {...common} rows={NAMES} />);
        expect(shown()).toEqual(NAMES.slice(0, 5));
        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(shown()).toEqual(NAMES.slice(5));
        expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    });

    it("shows the last page when the rows get fewer", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<ReportTable {...common} rows={NAMES} />);
        await user.click(screen.getByRole("button", { name: "Next" }));
        rerender(<ReportTable {...common} rows={NAMES.slice(0, 2)} />);
        expect(shown()).toEqual(["Ada", "Bola"]);
    });

    it("shows a server's page whole, and asks for the next one", async () => {
        const user = userEvent.setup();
        const onPageChange = vi.fn();
        render(
            <ReportTable
                {...common}
                rows={NAMES.slice(5)}
                paging={{ page: 2, totalPages: 3, onPageChange }}
            />,
        );
        expect(shown()).toEqual(["Femi", "Gozie"]);
        expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Next" }));
        expect(onPageChange).toHaveBeenCalledExactlyOnceWith(3);
    });

    it("can be scrolled by keyboard, and is named by its title", () => {
        render(<ReportTable {...common} rows={NAMES} />);
        expect(
            within(
                screen.getAllByRole("region", { name: "Carers" })[0],
            ).getByRole("region", { name: "Carers" }),
        ).toHaveAttribute("tabindex", "0");
    });

    it("shows the empty state in place of the table and its pages", () => {
        render(<ReportTable {...common} rows={[]} empty={<p>Nobody yet</p>} />);
        expect(screen.getByText("Nobody yet")).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    });
});
