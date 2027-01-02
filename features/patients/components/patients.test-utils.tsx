import * as React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import {
    NuqsTestingAdapter,
    type OnUrlUpdateFunction,
} from "nuqs/adapters/testing";
import { expect } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import runsReducer from "@/features/finance/reducer/runsSlice";
import liveMapReducer from "@/features/visits/reducer/liveMapSlice";
import { setSession } from "@/lib/api/session";
import { TestProviders } from "@/lib/test/TestProviders";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

export const READ_ONLY = "readonly@careconnect.test";

/** Shows what a screen throws while rendering, such as `notFound()`. */
export class Thrown extends React.Component<
    { children: React.ReactNode },
    { error: Error | null }
> {
    state = { error: null as Error | null };
    static getDerivedStateFromError(error: Error) {
        return { error };
    }
    render() {
        const { error } = this.state;
        return error ? (
            <p>{`Thrown: ${error.message}`}</p>
        ) : (
            this.props.children
        );
    }
}
export const notFoundPage = () =>
    screen.findByText(/Thrown: NEXT_HTTP_ERROR_FALLBACK;404/);

/** Renders a patient screen for a signed in Tenant Admin, or `email`. */
export async function renderPatients(
    ui: React.ReactNode,
    {
        search = "",
        email = "anyone@careconnect.test",
        onUrlUpdate,
    }: {
        search?: string;
        email?: string;
        onUrlUpdate?: OnUrlUpdateFunction;
    } = {},
) {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
    const store = configureStore({
        reducer: {
            auth: authReducer,
            liveMap: liveMapReducer,
            runs: runsReducer,
        },
    });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter
            hasMemory
            searchParams={search}
            onUrlUpdate={onUrlUpdate}
        >
            <TestProviders store={store}>
                <Thrown>{ui}</Thrown>
            </TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

/** Nothing on screen is loading any more. */
export const settled = () =>
    waitFor(() => {
        expect(document.querySelector('[aria-busy="true"]')).toBeNull();
        expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument();
    });

/** The mock API's patient PC-000`n` now. */
export function patientNow(n: number) {
    const patient = getMockStore().patients.find(
        ({ detail }) => detail.id === mockPatientId(n),
    );
    if (!patient) throw new Error(`No patient ${n}`);
    return patient;
}

export const button = (name: string | RegExp) =>
    screen.getByRole("button", { name });
export const findButton = (name: string | RegExp) =>
    screen.findByRole("button", { name });

/** Opens a select by its label and picks an option. */
export async function choose(user: UserEvent, label: string, option: string) {
    await user.click(screen.getByLabelText(label));
    await user.click(await screen.findByRole("option", { name: option }));
}

/** The open dialog with this title. */
export const dialog = async (name: string) =>
    within(
        await screen.findByRole(
            /\?$|^Confirm/.test(name) ? "alertdialog" : "dialog",
            { name },
        ),
    );
