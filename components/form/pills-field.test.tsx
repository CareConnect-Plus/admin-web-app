import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FieldHelperProps, FieldMetaProps } from "formik";
import { useFormik } from "formik";
import * as Yup from "yup";
import { describe, expect, it } from "vitest";

import { Form } from "./form";
import { PillsField } from "./pills-field";

// covers: spec 0031 AC-15 (the pills behind the patient form's health answers)

type Values = { walk: string | null; aids: string[] };

function Pills({ aids = [] }: { aids?: string[] }) {
    const formik = useFormik<Values>({
        initialValues: { walk: null, aids },
        validationSchema: Yup.object({
            walk: Yup.string().nullable().required("Choose Yes or No"),
            aids: Yup.array().min(1, "Choose at least one"),
        }),
        onSubmit: () => {},
    });
    return (
        <Form formik={formik} aria-label="Mobility">
            <PillsField
                boxed
                label="Can walk?"
                options={[
                    { value: "yes", label: "Yes" },
                    { value: "no", label: "No" },
                ]}
                field={formik.getFieldProps("walk")}
                meta={
                    formik.getFieldMeta("walk") as FieldMetaProps<string | null>
                }
                helpers={
                    formik.getFieldHelpers("walk") as FieldHelperProps<
                        string | null
                    >
                }
            >
                <p>Under the pills</p>
            </PillsField>
            <PillsField
                multiple
                labelHidden
                label="Aids"
                options={["Stick", "Frame", "Wheelchair"].map(value => ({
                    value,
                    label: value,
                }))}
                field={formik.getFieldProps("aids")}
                meta={formik.getFieldMeta("aids") as FieldMetaProps<string[]>}
                helpers={
                    formik.getFieldHelpers("aids") as FieldHelperProps<string[]>
                }
            />
            <output data-testid="aids">{formik.values.aids.join(",")}</output>
            <button type="submit">Save</button>
        </Form>
    );
}

const radio = (name: string) => screen.getByRole("radio", { name });
const box = (name: string) => screen.getByRole("checkbox", { name });

describe("PillsField", () => {
    it("picks one option and moves with the arrow keys", async () => {
        const user = userEvent.setup();
        render(<Pills />);
        await user.click(radio("Yes"));
        expect(radio("Yes")).toBeChecked();
        await user.keyboard("{ArrowRight}");
        expect(radio("No")).toBeChecked();
        expect(radio("Yes")).not.toBeChecked();
    });

    it("keeps several values in the options' order, whatever the click order", async () => {
        const user = userEvent.setup();
        render(<Pills />);
        await user.click(box("Wheelchair"));
        await user.click(box("Stick"));
        expect(screen.getByTestId("aids")).toHaveTextContent(
            /^Stick,Wheelchair$/,
        );
        await user.click(box("Wheelchair"));
        expect(screen.getByTestId("aids")).toHaveTextContent(/^Stick$/);
    });

    it("starts with the saved values ticked", () => {
        render(<Pills aids={["Frame"]} />);
        expect(box("Frame")).toBeChecked();
        expect(box("Stick")).not.toBeChecked();
    });

    it("names each group, even when the label is hidden", () => {
        render(<Pills />);
        expect(
            screen.getByRole("radiogroup", { name: "Can walk?" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("group", { name: "Aids" })).toBeInTheDocument();
    });

    it("shows what sits under the pills only as part of the box", () => {
        render(<Pills />);
        expect(screen.getByText("Under the pills")).toBeVisible();
        expect(
            screen.getByRole("radiogroup", { name: "Can walk?" }),
        ).not.toHaveTextContent("Under the pills");
    });

    it("ties the error to the group and marks each option invalid", async () => {
        const user = userEvent.setup();
        render(<Pills />);
        await user.click(screen.getByRole("button", { name: "Save" }));
        expect(await screen.findByText("Choose Yes or No")).toBeVisible();
        expect(
            screen.getByRole("radiogroup", { name: "Can walk?" }),
        ).toHaveAccessibleDescription("Choose Yes or No");
        expect(radio("Yes")).toBeInvalid();
        expect(box("Stick")).toBeInvalid();
    });

    it("waits until focus leaves the whole group before showing an error", async () => {
        const user = userEvent.setup();
        render(<Pills />);
        await user.click(box("Stick"));
        await user.click(box("Stick"));
        await user.tab();
        expect(box("Frame")).toHaveFocus();
        expect(
            screen.queryByText("Choose at least one"),
        ).not.toBeInTheDocument();
        await user.tab();
        await user.tab();
        expect(await screen.findByText("Choose at least one")).toBeVisible();
    });
});
