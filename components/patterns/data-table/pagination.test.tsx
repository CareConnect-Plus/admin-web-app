import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Pagination } from "./pagination";

// covers: AC-13

describe("Pagination", () => {
    it.each([0, 1])("renders nothing when there are %i pages", totalPages => {
        const { container } = render(
            <Pagination
                page={1}
                totalPages={totalPages}
                onPageChange={vi.fn()}
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it.each([0, 1])(
        "with alwaysShow, keeps the row at %i pages with both ends blocked",
        totalPages => {
            render(
                <Pagination
                    page={1}
                    totalPages={totalPages}
                    onPageChange={vi.fn()}
                    alwaysShow
                />,
            );
            expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
            for (const name of ["Previous", "Next"]) {
                expect(screen.getByRole("button", { name })).toHaveAttribute(
                    "aria-disabled",
                    "true",
                );
            }
        },
    );

    it("shows Page X of Y inside a named navigation", () => {
        render(
            <Pagination
                page={2}
                totalPages={4}
                onPageChange={vi.fn()}
                label="Sessions pages"
            />,
        );
        const nav = screen.getByRole("navigation", { name: "Sessions pages" });
        expect(nav).toHaveTextContent("Page 2 of 4");
    });

    it("never shows a page past the last one", () => {
        render(<Pagination page={9} totalPages={4} onPageChange={vi.fn()} />);
        expect(screen.getByText("Page 4 of 4")).toBeInTheDocument();
    });

    it("moves one page forward and back", async () => {
        const user = userEvent.setup();
        const onPageChange = vi.fn();
        render(
            <Pagination page={2} totalPages={4} onPageChange={onPageChange} />,
        );

        await user.click(screen.getByRole("button", { name: "Next" }));
        await user.click(screen.getByRole("button", { name: "Previous" }));

        expect(onPageChange.mock.calls).toEqual([[3], [1]]);
    });

    it("blocks Previous on the first page but keeps it focusable", async () => {
        const user = userEvent.setup();
        const onPageChange = vi.fn();
        render(
            <Pagination page={1} totalPages={4} onPageChange={onPageChange} />,
        );
        const previous = screen.getByRole("button", { name: "Previous" });

        await user.click(previous);
        await user.tab();

        expect(previous).toHaveAttribute("aria-disabled", "true");
        expect(previous).toHaveFocus();
        expect(onPageChange).not.toHaveBeenCalled();
    });

    it("blocks Next on the last page", async () => {
        const user = userEvent.setup();
        const onPageChange = vi.fn();
        render(
            <Pagination page={4} totalPages={4} onPageChange={onPageChange} />,
        );
        const next = screen.getByRole("button", { name: "Next" });

        await user.click(next);

        expect(next).toHaveAttribute("aria-disabled", "true");
        expect(onPageChange).not.toHaveBeenCalled();
    });
});
