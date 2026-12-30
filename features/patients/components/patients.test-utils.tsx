import { configureStore } from "@reduxjs/toolkit";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { readPatientsStub } from "@/features/patients/stubs/patients";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

export const READ_ONLY = "readonly@careconnect.test";

/** Renders a patient screen for a signed in Tenant Admin, or `email`. */
export function renderPatients(
    ui: React.ReactNode,
    {
        search = "",
        email = "anyone@careconnect.test",
    }: { search?: string; email?: string } = {},
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter hasMemory searchParams={search}>
            <TestProviders store={store}>{ui}</TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

/** The stub store's patient now. */
export function patientNow(id: string) {
    const patient = readPatientsStub().find(item => item.id === id);
    if (!patient) throw new Error(`No patient ${id}`);
    return patient;
}

export const button = (name: string | RegExp) =>
    screen.getByRole("button", { name });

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
            {
                name,
            },
        ),
    );
