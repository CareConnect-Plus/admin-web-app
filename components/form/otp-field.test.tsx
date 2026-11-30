import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormik } from "formik";
import { describe, expect, it, vi } from "vitest";
import * as Yup from "yup";

import { Form } from "./form";
import { OtpField } from "./otp-field";
import { SubmitButton } from "./submit-button";

// covers: AC-17 (helpers), AC-20, AC-21 (focus on slot 1)

function OtpForm({
    onComplete,
    onValue,
}: {
    onComplete?: (code: string) => void;
    onValue?: (code: string) => void;
}) {
    const formik = useFormik({
        initialValues: { code: "" },
        validationSchema: Yup.object({
            code: Yup.string()
                .length(6, "Enter the 6 digit code")
                .required("Enter the 6 digit code"),
        }),
        onSubmit: async () => {},
    });
    onValue?.(formik.values.code);
    return (
        <Form formik={formik}>
            <OtpField
                label="Verification code"
                required
                field={formik.getFieldProps("code")}
                meta={formik.getFieldMeta("code")}
                helpers={formik.getFieldHelpers("code")}
                onComplete={onComplete}
            />
            <SubmitButton formik={formik}>Verify</SubmitButton>
        </Form>
    );
}

const slots = () => screen.getAllByRole("textbox");

describe("OtpField", () => {
    it("renders six slots in a group named by the label", () => {
        render(<OtpForm />);
        expect(
            screen.getByRole("group", { name: "Verification code" }),
        ).toBeInTheDocument();
        expect(slots()).toHaveLength(6);
    });

    it("names slots 2 to 6 as Digit N of 6", () => {
        render(<OtpForm />);
        slots()
            .slice(1)
            .forEach((slot, index) =>
                expect(slot).toHaveAccessibleName(`Digit ${index + 2} of 6`),
            );
    });

    it("asks for one time code autofill and the number pad", () => {
        render(<OtpForm />);
        expect(slots()[0]).toHaveAttribute("autocomplete", "one-time-code");
        slots().forEach(slot =>
            expect(slot).toHaveAttribute("inputmode", "numeric"),
        );
    });

    it("fills every slot from one paste, dropping non digits, and calls onComplete", async () => {
        const user = userEvent.setup();
        const onComplete = vi.fn();
        const onValue = vi.fn();
        render(<OtpForm onComplete={onComplete} onValue={onValue} />);

        await user.click(slots()[0]);
        await user.paste("12a3456");

        expect(slots().map(slot => (slot as HTMLInputElement).value)).toEqual([
            "1",
            "2",
            "3",
            "4",
            "5",
            "6",
        ]);
        expect(onComplete).toHaveBeenCalledWith("123456");
        expect(onValue).toHaveBeenLastCalledWith("123456");
    });

    it("ignores letters typed into a slot", async () => {
        const user = userEvent.setup();
        const onValue = vi.fn();
        render(<OtpForm onValue={onValue} />);

        await user.click(slots()[0]);
        await user.keyboard("a");

        expect((slots()[0] as HTMLInputElement).value).toBe("");
        expect(onValue).toHaveBeenLastCalledWith("");
    });

    it("shows the error and focuses slot 1 when submitted empty", async () => {
        const user = userEvent.setup();
        render(<OtpForm />);

        await user.click(screen.getByRole("button", { name: "Verify" }));

        expect(
            await screen.findByText("Enter the 6 digit code"),
        ).toBeInTheDocument();
        await waitFor(() => expect(slots()[0]).toHaveFocus());
        expect(slots()[0]).toHaveAttribute("aria-invalid", "true");
    });

    it("does not show an error while moving between slots", async () => {
        const user = userEvent.setup();
        render(<OtpForm />);

        await user.click(slots()[0]);
        await user.click(slots()[1]);

        expect(
            screen.queryByText("Enter the 6 digit code"),
        ).not.toBeInTheDocument();
    });
});
