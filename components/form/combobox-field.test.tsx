import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormik } from "formik";
import { describe, expect, it, vi } from "vitest";

import { ComboboxField, type LoadOptions } from "./combobox-field";
import type { SelectOption } from "./select-field";

const CITIES: SelectOption[] = [
    { value: "lagos", label: "Lagos" },
    { value: "london", label: "London" },
    { value: "leeds", label: "Leeds" },
];

type Source =
    { options: readonly SelectOption[] } | { loadOptions: LoadOptions };

function Harness({
    source,
    onValue,
}: {
    source: Source;
    onValue?: (value: string | null) => void;
}) {
    const formik = useFormik<{ city: string | null }>({
        initialValues: { city: null },
        onSubmit: () => undefined,
    });
    onValue?.(formik.values.city);
    return (
        <ComboboxField
            label="City"
            field={formik.getFieldProps("city")}
            meta={formik.getFieldMeta("city")}
            helpers={formik.getFieldHelpers("city")}
            {...source}
        />
    );
}

describe("ComboboxField with static options", () => {
    it("lists every option and stores the picked value", async () => {
        const user = userEvent.setup();
        const onValue = vi.fn();
        render(<Harness source={{ options: CITIES }} onValue={onValue} />);

        await user.click(screen.getByRole("combobox", { name: /City/ }));
        expect(
            (await screen.findAllByRole("option")).map(o => o.textContent),
        ).toEqual(["Lagos", "London", "Leeds"]);

        await user.click(screen.getByRole("option", { name: "London" }));

        expect(onValue).toHaveBeenLastCalledWith("london");
        expect(screen.getByRole("combobox", { name: /City/ })).toHaveValue(
            "London",
        );
    });
});

describe("ComboboxField with async options", () => {
    function searchFor(query: string) {
        const lower = query.toLowerCase();
        return CITIES.filter(city => city.label.toLowerCase().includes(lower));
    }

    it("asks for 2 characters before searching", async () => {
        const user = userEvent.setup();
        const loadOptions = vi.fn<LoadOptions>(async q => searchFor(q));
        render(<Harness source={{ loadOptions }} />);

        await user.type(screen.getByRole("combobox", { name: /City/ }), "l");

        expect(
            await screen.findByText("Type at least 2 characters to search"),
        ).toBeInTheDocument();
        expect(loadOptions).not.toHaveBeenCalled();
    });

    it("lists the search results", async () => {
        const user = userEvent.setup();
        const loadOptions = vi.fn<LoadOptions>(async q => searchFor(q));
        render(<Harness source={{ loadOptions }} />);

        await user.type(screen.getByRole("combobox", { name: /City/ }), "lo");

        expect(
            await screen.findByRole("option", { name: "London" }),
        ).toBeInTheDocument();
        expect(loadOptions).toHaveBeenLastCalledWith(
            "lo",
            expect.any(AbortSignal),
        );
        expect(screen.queryByRole("option", { name: "Leeds" })).toBeNull();
    });

    it("keeps the picked option listed when a new search leaves it out", async () => {
        const user = userEvent.setup();
        const loadOptions = vi.fn<LoadOptions>(async q => searchFor(q));
        const onValue = vi.fn();
        render(<Harness source={{ loadOptions }} onValue={onValue} />);
        const input = screen.getByRole("combobox", { name: /City/ });

        await user.type(input, "lo");
        await user.click(await screen.findByRole("option", { name: "London" }));
        expect(onValue).toHaveBeenLastCalledWith("london");

        // Type over the label; emptying the input would clear the pick.
        await user.tripleClick(input);
        await user.keyboard("le");

        expect(
            await screen.findByRole("option", { name: "Leeds" }),
        ).toBeInTheDocument();
        expect(onValue).toHaveBeenLastCalledWith("london");
        expect(
            screen.getByRole("option", { name: "London" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("option", { name: "Lagos" })).toBeNull();
    });
});
