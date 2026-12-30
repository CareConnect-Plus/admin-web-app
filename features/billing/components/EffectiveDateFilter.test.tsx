import * as React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DateRange } from "@/components/patterns/data-table";

import { EffectiveDateFilter } from "./EffectiveDateFilter";

// covers: spec 0025 AC-3

const NOVEMBER = { from: "2026-11-01", to: "2026-11-30" };

function setup(initial: DateRange | null = NOVEMBER) {
    const onChange = vi.fn();
    function Host() {
        const [value, setValue] = React.useState(initial);
        return (
            <EffectiveDateFilter
                value={value}
                onChange={next => {
                    onChange(next);
                    setValue(next);
                }}
            />
        );
    }
    render(<Host />);
    return { user: userEvent.setup(), onChange };
}

const trigger = () =>
    screen.getByRole("button", { name: /^Effective Date Range/ });
const day = (name: RegExp) => screen.findByRole("button", { name });

describe("EffectiveDateFilter", () => {
    it.each([
        ["in order", /\b10 November/, /\b20 November/],
        ["last day first", /\b20 November/, /\b10 November/],
    ])("sets the range after two clicks, %s", async (_, first, second) => {
        const { user, onChange } = setup();
        await user.click(trigger());
        await user.click(await day(first));
        expect(onChange).not.toHaveBeenCalled();
        await user.click(await day(second));

        expect(onChange).toHaveBeenCalledExactlyOnceWith({
            from: "2026-11-10",
            to: "2026-11-20",
        });
        expect(trigger()).toHaveAccessibleName(
            /^Effective Date Range:\s*10 Nov 2026 to 20 Nov 2026$/,
        );
        await waitFor(() =>
            expect(screen.queryByRole("grid")).not.toBeInTheDocument(),
        );
    });

    it("forgets a half chosen range when closed", async () => {
        const { user, onChange } = setup();
        await user.click(trigger());
        await user.click(await day(/\b10 November/));
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("grid")).not.toBeInTheDocument(),
        );
        expect(onChange).not.toHaveBeenCalled();
    });

    it("clears the range and moves focus back to the filter", async () => {
        const { user, onChange } = setup();
        await user.click(
            screen.getByRole("button", { name: "Clear Effective Date Range" }),
        );
        expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
        expect(trigger()).toHaveFocus();
        expect(
            screen.queryByRole("button", { name: /^Clear/ }),
        ).not.toBeInTheDocument();
    });
});
