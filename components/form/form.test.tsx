import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useFormik, type FormikHelpers } from "formik";
import { describe, expect, it, vi } from "vitest";
import * as Yup from "yup";

import { CheckboxField } from "./checkbox-field";
import { Form } from "./form";
import { SubmitButton } from "./submit-button";
import { TextField } from "./text-field";

// The sign in example from docs/design.md.
// covers: AC-17, AC-18, AC-19 (TextField, password toggle, CheckboxField), AC-21

type Values = { email: string; password: string; remember: boolean };

const schema = Yup.object({
    email: Yup.string()
        .email("Enter a valid email")
        .required("Enter your email"),
    password: Yup.string().required("Enter your password"),
});

function SignIn({
    onSubmit,
    onValues,
}: {
    onSubmit: (
        values: Values,
        helpers: FormikHelpers<Values>,
    ) => Promise<void> | void;
    onValues?: (values: Values) => void;
}) {
    const formik = useFormik<Values>({
        initialValues: { email: "", password: "", remember: false },
        validationSchema: schema,
        onSubmit,
    });
    onValues?.(formik.values);
    return (
        <Form formik={formik}>
            <TextField
                label="Email"
                type="email"
                required
                hint="Your work email"
                field={formik.getFieldProps("email")}
                meta={formik.getFieldMeta("email")}
            />
            <TextField
                label="Password"
                type="password"
                required
                field={formik.getFieldProps("password")}
                meta={formik.getFieldMeta("password")}
            />
            <CheckboxField
                label="Remember me"
                field={formik.getFieldProps({
                    name: "remember",
                    type: "checkbox",
                })}
                meta={formik.getFieldMeta("remember")}
            />
            <SubmitButton formik={formik}>Sign in</SubmitButton>
        </Form>
    );
}

const email = () => screen.getByLabelText(/^Email/);
const password = () => screen.getByLabelText(/^Password/);
const signIn = () => screen.getByRole("button", { name: "Sign in" });

describe("sign in form (Form + TextField + CheckboxField + SubmitButton)", () => {
    it("labels inputs, marks them required and links the hint, before any error", () => {
        render(<SignIn onSubmit={vi.fn()} />);
        expect(email()).toHaveAttribute("aria-required", "true");
        expect(email()).not.toHaveAttribute("aria-invalid");
        expect(email()).toHaveAccessibleDescription("Your work email");
    });

    it("uses generated ids, not the field name", () => {
        render(<SignIn onSubmit={vi.fn()} />);
        expect(email().id).not.toBe("email");
        expect(email().id).not.toBe("");
    });

    it("does not show an error before the field is touched", () => {
        render(<SignIn onSubmit={vi.fn()} />);
        expect(screen.queryByText("Enter your email")).not.toBeInTheDocument();
    });

    it("keeps Sign in pressable while the values are invalid", () => {
        render(<SignIn onSubmit={vi.fn()} />);
        expect(signIn()).toBeEnabled();
        expect(signIn()).not.toHaveAttribute("aria-disabled");
    });

    // An error shown between press and release moves the button, and the
    // browser then sends no click.
    it("shows no error while the mouse is down on Sign in, then submits", async () => {
        const user = userEvent.setup();
        render(<SignIn onSubmit={vi.fn()} />);
        await user.type(email(), "not an email");

        await user.pointer({ keys: "[MouseLeft>]", target: signIn() });
        expect(email()).toHaveFocus();
        await expect(
            screen.findByText("Enter a valid email", {}, { timeout: 200 }),
        ).rejects.toThrow();

        await user.pointer({ keys: "[/MouseLeft]", target: signIn() });
        expect(
            await screen.findByText("Enter a valid email"),
        ).toBeInTheDocument();
        expect(screen.getByText("Enter your password")).toBeInTheDocument();
    });

    it("on an empty submit shows both errors, focuses Email and announces the count", async () => {
        const user = userEvent.setup();
        const onSubmit = vi.fn();
        render(<SignIn onSubmit={onSubmit} />);

        await user.click(signIn());

        expect(await screen.findByText("Enter your email")).toBeInTheDocument();
        expect(screen.getByText("Enter your password")).toBeInTheDocument();
        await waitFor(() => expect(email()).toHaveFocus());
        expect(email()).toHaveAttribute("aria-invalid", "true");
        expect(email()).toHaveAccessibleDescription(
            "Your work email Enter your email",
        );
        await waitFor(() =>
            expect(screen.getByRole("status")).toHaveTextContent(
                "2 fields need attention",
            ),
        );
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it("uses the singular when one field is invalid", async () => {
        const user = userEvent.setup();
        render(<SignIn onSubmit={vi.fn()} />);

        await user.type(email(), "not-an-email");
        await user.type(password(), "secret");
        await user.click(signIn());

        await waitFor(() => expect(email()).toHaveFocus());
        expect(screen.getByText("Enter a valid email")).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.getByRole("status")).toHaveTextContent(
                "1 field needs attention",
            ),
        );
    });

    it("submits once, shows busy and ignores extra Enters while running", async () => {
        const user = userEvent.setup();
        let finish!: () => void;
        const onSubmit = vi.fn(
            () => new Promise<void>(resolve => (finish = resolve)),
        );
        render(<SignIn onSubmit={onSubmit} />);

        await user.type(email(), "ada@example.com");
        await user.type(password(), "secret");
        await user.click(signIn());
        await waitFor(() =>
            expect(signIn()).toHaveAttribute("aria-busy", "true"),
        );
        await user.keyboard("{Enter}{Enter}");
        await user.click(signIn());

        expect(onSubmit).toHaveBeenCalledTimes(1);
        finish();
        await waitFor(() => expect(signIn()).not.toHaveAttribute("aria-busy"));
    });

    it("focuses and announces server field errors set in onSubmit (the 422 path)", async () => {
        const user = userEvent.setup();
        render(
            <SignIn
                onSubmit={async (_values, helpers) => {
                    await Promise.resolve();
                    helpers.setErrors({
                        email: "This email is not registered",
                    });
                }}
            />,
        );

        await user.type(email(), "ada@example.com");
        await user.type(password(), "secret");
        await user.click(signIn());

        expect(
            await screen.findByText("This email is not registered"),
        ).toBeInTheDocument();
        await waitFor(() => expect(email()).toHaveFocus());
        await waitFor(() =>
            expect(screen.getByRole("status")).toHaveTextContent(
                "1 field needs attention",
            ),
        );
    });

    it("toggles the password between hidden and shown", async () => {
        const user = userEvent.setup();
        render(<SignIn onSubmit={vi.fn()} />);
        await user.type(password(), "secret");

        const toggle = screen.getByRole("button", { name: "Show password" });
        await user.click(toggle);
        expect(password()).toHaveAttribute("type", "text");
        expect(
            screen.getByRole("button", { name: "Hide password" }),
        ).toHaveAttribute("aria-pressed", "true");

        await user.click(screen.getByRole("button", { name: "Hide password" }));
        expect(password()).toHaveAttribute("type", "password");
    });

    it("ticks Remember me by click and by Space, and Formik follows", async () => {
        const user = userEvent.setup();
        const onValues = vi.fn();
        render(<SignIn onSubmit={vi.fn()} onValues={onValues} />);
        const box = screen.getByRole("checkbox", { name: "Remember me" });

        await user.click(box);
        expect(box).toBeChecked();
        expect(onValues).toHaveBeenLastCalledWith(
            expect.objectContaining({ remember: true }),
        );

        await user.keyboard(" ");
        expect(box).not.toBeChecked();
        expect(onValues).toHaveBeenLastCalledWith(
            expect.objectContaining({ remember: false }),
        );
    });
});
