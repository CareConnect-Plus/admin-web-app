import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import authReducer, {
    login,
    setPermissions,
} from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";

import { Can } from "./Can";

// covers: AC-5 (<Can> renders children or fallback, hides instead of disabling), AC-15 (live updates)

function setup(ui: React.ReactNode, permissions?: Permission[]) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (permissions) {
        store.dispatch(
            login({
                ...stubAdminUser("kyc@careconnect.test"),
                permissions,
            }),
        );
    }
    const view = render(<Provider store={store}>{ui}</Provider>);
    return { ...view, store };
}

describe("Can", () => {
    it("shows its children when the admin passes the check", () => {
        setup(
            <Can permission="CARE_STAFF.write">
                <button type="button">Approve</button>
            </Can>,
            ["CARE_STAFF.write"],
        );
        expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    });

    it("hides its children when the admin fails the check, rather than disabling them", () => {
        const { container } = setup(
            <Can permission="CARE_STAFF.write">
                <button type="button">Approve</button>
            </Can>,
            ["CARE_STAFF.read"],
        );
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(container).toBeEmptyDOMElement();
    });

    it("shows the fallback instead when given one", () => {
        setup(
            <Can permission="CARE_STAFF.write" fallback={<p>View only</p>}>
                <button type="button">Approve</button>
            </Can>,
            ["CARE_STAFF.read"],
        );
        expect(screen.getByText("View only")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("hides everything while signed out", () => {
        const { container } = setup(
            <Can permission="CARE_STAFF.read">
                <p>Queue</p>
            </Can>,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("hides its children for an empty anyOf", () => {
        const { container } = setup(
            <Can permission={{ anyOf: [] }}>
                <p>Secret</p>
            </Can>,
            ["CARE_STAFF.read"],
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("updates on screen at once when permissions change", () => {
        const { store } = setup(
            <Can permission="CARE_STAFF.write" fallback={<p>View only</p>}>
                <button type="button">Approve</button>
            </Can>,
            ["CARE_STAFF.write"],
        );

        act(() => {
            store.dispatch(setPermissions([]));
        });
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByText("View only")).toBeInTheDocument();

        act(() => {
            store.dispatch(setPermissions(["CARE_STAFF.write"]));
        });
        expect(
            screen.getByRole("button", { name: "Approve" }),
        ).toBeInTheDocument();
    });
});
