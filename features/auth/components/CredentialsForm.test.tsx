import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";
import { TestProviders } from "@/lib/test/TestProviders";

import { CredentialsForm } from "./CredentialsForm";

// covers: spec 0002, coming back from the code step keeps the email and starts in Password

type Props = Partial<React.ComponentProps<typeof CredentialsForm>>;

function setup(props: Props = {}) {
    const store = configureStore({ reducer: { auth: authReducer } });
    const element = (next: Props) => (
        <TestProviders store={store}>
            <CredentialsForm
                portal="TENANT"
                onChallenge={vi.fn()}
                {...props}
                {...next}
            />
        </TestProviders>
    );
    const view = render(element({}));
    return {
        ...view,
        rerenderWith: (next: Props) => view.rerender(element(next)),
    };
}

describe("CredentialsForm focus on arrival", () => {
    it("focuses Password when it opens with a kept email", () => {
        setup({ initialEmail: "a@careconnect.test" });

        expect(screen.getByLabelText(/^Password/)).toHaveFocus();
        expect(screen.getByLabelText(/^Email address/)).toHaveValue(
            "a@careconnect.test",
        );
    });

    it("leaves focus alone on a first visit with no email", () => {
        setup();

        expect(screen.getByLabelText(/^Password/)).not.toHaveFocus();
    });

    it("does not move focus again when a prop changes later", () => {
        const { rerenderWith } = setup({ initialEmail: "a@careconnect.test" });
        const email = screen.getByLabelText(/^Email address/);
        email.focus();

        rerenderWith({ initialEmail: "b@careconnect.test" });

        expect(email).toHaveFocus();
    });

    it("does not move focus when a later prop adds an email", () => {
        const { rerenderWith } = setup();

        rerenderWith({ initialEmail: "a@careconnect.test" });

        expect(screen.getByLabelText(/^Password/)).not.toHaveFocus();
    });
});
