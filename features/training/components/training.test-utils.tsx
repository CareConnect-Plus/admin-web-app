import { configureStore } from "@reduxjs/toolkit";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

/** Renders a training screen for a signed in admin: Tenant Admin by default. */
export function renderAs(
    screen: React.ReactNode,
    email = "anyone@careconnect.test",
) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter hasMemory>
            <TestProviders store={store}>{screen}</TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

export const READ_ONLY = "readonly@careconnect.test";

/**
 * The accessibility problems axe finds on the page, as "rule: element". Contrast
 * needs real layout, so `scripts/check-contrast.mjs` covers it; `region` needs
 * the app shell's landmarks, which these tests leave out.
 */
export async function a11yProblems() {
    const { violations } = await axe.run(document.body, {
        rules: {
            "color-contrast": { enabled: false },
            region: { enabled: false },
        },
    });
    return violations.flatMap(rule =>
        rule.nodes.map(node => `${rule.id}: ${node.html.slice(0, 200)}`),
    );
}
