import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { TestProviders } from "@/lib/test/TestProviders";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/features/auth/reducer/authSlice";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams("next=%2Fkyc"),
}));

import SignInPage, { metadata } from "./page";

// covers: AC-10 (the sign in page still renders the form, inside a Suspense boundary for useSearchParams)

describe("sign in page", () => {
    it("keeps the tab title Sign in", () => {
        expect(metadata.title).toBe("Sign in");
    });

    it("renders the sign in form for a signed out visitor", async () => {
        const store = configureStore({ reducer: { auth: authReducer } });
        render(
            <TestProviders store={store}>
                <SignInPage />
            </TestProviders>,
        );
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Welcome back",
            }),
        ).toBeInTheDocument();
    });
});
