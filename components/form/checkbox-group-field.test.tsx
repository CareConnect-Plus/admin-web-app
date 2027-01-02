import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormik } from "formik";
import { describe, expect, it } from "vitest";
import * as Yup from "yup";

import { CheckboxGroupField } from "./checkbox-group-field";

// covers: spec 0010 AC-24 (the staff types of a pay band)

const OPTIONS = ["One", "Two", "Three"].map(label => ({
    value: label.toLowerCase(),
    label,
}));

function Demo() {
    const formik = useFormik<{ types: string[] }>({
        initialValues: { types: [] },
        validationSchema: Yup.object({
            types: Yup.array().min(1, "Choose at least one"),
        }),
        onSubmit: () => {},
    });
    return (
        <>
            <CheckboxGroupField
                label="Types"
                size="lg"
                options={OPTIONS}
                field={formik.getFieldProps("types")}
                meta={formik.getFieldMeta("types")}
                helpers={formik.getFieldHelpers("types")}
            />
            <p>{`Value: ${formik.values.types.join(",")}`}</p>
            <button>After</button>
        </>
    );
}

describe("CheckboxGroupField", () => {
    it("keeps the options' order, whatever is ticked first", async () => {
        const user = userEvent.setup();
        render(<Demo />);
        await user.click(screen.getByText("Three"));
        await user.click(screen.getByText("One"));
        expect(screen.getByText("Value: one,three")).toBeVisible();
        await user.click(screen.getByText("Three"));
        expect(screen.getByText("Value: one")).toBeVisible();
    });

    it("is a named group that works with the keyboard", async () => {
        const user = userEvent.setup();
        render(<Demo />);
        expect(screen.getByRole("group", { name: "Types" })).toBeVisible();
        await user.tab();
        expect(screen.getByRole("checkbox", { name: "One" })).toHaveFocus();
        await user.keyboard(" ");
        expect(screen.getByRole("checkbox", { name: "One" })).toBeChecked();
    });

    it("shows its error only after focus leaves the whole group, tied to it", async () => {
        const user = userEvent.setup();
        render(<Demo />);
        await user.tab();
        await user.tab();
        expect(screen.queryByText("Choose at least one")).toBeNull();
        await user.click(screen.getByRole("button", { name: "After" }));
        expect(await screen.findByText("Choose at least one")).toBeVisible();
        expect(screen.getByRole("group")).toHaveAccessibleDescription(
            "Choose at least one",
        );
    });
});
