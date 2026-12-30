import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormik } from "formik";
import { afterEach, describe, expect, it } from "vitest";

import { CheckboxField } from "./checkbox-field";

function Harness({
    bordered,
    disabled,
    error,
}: {
    bordered?: boolean;
    disabled?: boolean;
    error?: string;
}) {
    const formik = useFormik({
        initialValues: { agree: false },
        initialErrors: { agree: error },
        initialTouched: { agree: Boolean(error) },
        onSubmit: () => {},
    });
    return (
        <CheckboxField
            label="I agree"
            bordered={bordered}
            disabled={disabled}
            field={formik.getFieldProps({ name: "agree", type: "checkbox" })}
            meta={formik.getFieldMeta("agree")}
        />
    );
}

const box = () => screen.getByRole("checkbox", { name: "I agree" });

afterEach(cleanup);

describe("CheckboxField", () => {
    it.each([false, true])(
        "toggles from its label (bordered: %s)",
        async bordered => {
            const user = userEvent.setup();
            render(<Harness bordered={bordered} />);
            await user.click(screen.getByText("I agree"));
            expect(box()).toBeChecked();
            await user.click(screen.getByText("I agree"));
            expect(box()).not.toBeChecked();
        },
    );

    it("toggles from anywhere on the bordered card", async () => {
        const user = userEvent.setup();
        render(<Harness bordered />);
        await user.click(box().closest("label")!);
        expect(box()).toBeChecked();
    });

    it("links the error to the bordered checkbox", () => {
        render(<Harness bordered error="Tick this first" />);
        expect(box()).toHaveAttribute("aria-invalid", "true");
        expect(box()).toHaveAccessibleDescription("Tick this first");
    });

    it("does not toggle a disabled bordered card", async () => {
        const user = userEvent.setup();
        render(<Harness bordered disabled />);
        await user.click(screen.getByText("I agree"));
        expect(box()).not.toBeChecked();
    });
});
