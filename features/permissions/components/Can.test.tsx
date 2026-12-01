import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it } from "vitest";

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
                id: "stub-kyc_officer",
                name: "Stub KYC Officer",
                email: "kyc@careconnect.test",
                role: "KYC_OFFICER",
                portal: "tenant",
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
            <Can permission="kyc.decide">
                <button type="button">Approve</button>
            </Can>,
            ["kyc.decide"],
        );
        expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    });

    it("hides its children when the admin fails the check, rather than disabling them", () => {
        const { container } = setup(
            <Can permission="kyc.decide">
                <button type="button">Approve</button>
            </Can>,
            ["kyc.view"],
        );
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(container).toBeEmptyDOMElement();
    });

    it("shows the fallback instead when given one", () => {
        setup(
            <Can permission="kyc.decide" fallback={<p>View only</p>}>
                <button type="button">Approve</button>
            </Can>,
            ["kyc.view"],
        );
        expect(screen.getByText("View only")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("hides everything while signed out", () => {
        const { container } = setup(
            <Can permission="kyc.view">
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
            ["kyc.view"],
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("updates on screen at once when permissions change", () => {
        const { store } = setup(
            <Can permission="kyc.decide" fallback={<p>View only</p>}>
                <button type="button">Approve</button>
            </Can>,
            ["kyc.decide"],
        );

        act(() => {
            store.dispatch(setPermissions([]));
        });
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByText("View only")).toBeInTheDocument();

        act(() => {
            store.dispatch(setPermissions(["kyc.decide"]));
        });
        expect(
            screen.getByRole("button", { name: "Approve" }),
        ).toBeInTheDocument();
    });
});
