import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormik } from "formik";
import { describe, expect, it } from "vitest";

import { Form } from "./form";
import { RadioCardField } from "./radio-card-field";
import { TextField } from "./text-field";

// covers: spec 0008 AC-13 (a content slot outside the radio's label)

type Values = { mode: string; minutes: string };

function Timeout() {
    const formik = useFormik<Values>({
        initialValues: { mode: "default", minutes: "30" },
        onSubmit: () => {},
    });
    return (
        <Form formik={formik} aria-label="Timeout">
            <RadioCardField
                label="Timeout"
                field={formik.getFieldProps("mode")}
                meta={formik.getFieldMeta("mode")}
                helpers={formik.getFieldHelpers("mode")}
                options={[
                    { value: "default", label: "Platform default" },
                    {
                        value: "override",
                        label: "Override for this session",
                        content: (
                            <TextField
                                label="Minutes"
                                field={formik.getFieldProps("minutes")}
                                meta={formik.getFieldMeta("minutes")}
                            />
                        ),
                    },
                ]}
            />
        </Form>
    );
}

describe("RadioCardField content slot", () => {
    it("keeps the content out of the radio's name", () => {
        render(<Timeout />);
        expect(
            screen.getByRole("radio", { name: "Override for this session" }),
        ).toBeInTheDocument();
    });

    it("never selects the radio when the content is clicked or typed in", async () => {
        const user = userEvent.setup();
        render(<Timeout />);
        const box = screen.getByRole("textbox", { name: "Minutes" });

        await user.click(box);
        await user.clear(box);
        await user.type(box, "60");

        expect(box).toHaveValue("60");
        expect(
            screen.getByRole("radio", { name: "Platform default" }),
        ).toBeChecked();
        expect(
            screen.getByRole("radio", { name: "Override for this session" }),
        ).not.toBeChecked();
    });

    it("still selects the radio from its own label", async () => {
        const user = userEvent.setup();
        render(<Timeout />);
        await user.click(screen.getByText("Override for this session"));
        expect(
            screen.getByRole("radio", { name: "Override for this session" }),
        ).toBeChecked();
    });
});
