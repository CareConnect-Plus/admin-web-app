import { describe, expect, it } from "vitest";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import type { AdminUser } from "@/features/auth/types";

import reducer, {
    login,
    logout,
    selectPermissions,
    setPermissions,
} from "./authSlice";

// covers: AC-2 (permissions on the session, setPermissions, selectPermissions)

const user: AdminUser = {
    ...stubAdminUser("kyc@careconnect.test"),
    permissions: ["CARE_STAFF.read", "CARE_STAFF.write"],
};

const signedOut = () => reducer(undefined, { type: "init" });
const signedIn = () => reducer(signedOut(), login(user));

describe("authSlice permissions", () => {
    it("stores the permissions that come with login", () => {
        const state = signedIn();
        expect(selectPermissions({ auth: state })).toEqual([
            "CARE_STAFF.read",
            "CARE_STAFF.write",
        ]);
    });

    it("replaces the permission list with setPermissions", () => {
        const state = reducer(
            signedIn(),
            setPermissions(["VISITS_OPERATIONS.read"]),
        );
        expect(selectPermissions({ auth: state })).toEqual([
            "VISITS_OPERATIONS.read",
        ]);
        expect(state.user?.role.name).toBe("KYC Officer");
    });

    it("accepts an empty list from setPermissions", () => {
        const state = reducer(signedIn(), setPermissions([]));
        expect(selectPermissions({ auth: state })).toEqual([]);
        expect(state.isAuthenticated).toBe(true);
    });

    it("does nothing with setPermissions while signed out", () => {
        const before = signedOut();
        const after = reducer(before, setPermissions(["CARE_STAFF.read"]));
        expect(after).toEqual(before);
        expect(after.user).toBeNull();
    });

    it("returns an empty list when signed out", () => {
        expect(selectPermissions({ auth: signedOut() })).toEqual([]);
    });

    it("returns the same empty list every time while signed out, so effects do not rerun", () => {
        const state = { auth: signedOut() };
        expect(selectPermissions(state)).toBe(selectPermissions(state));
    });

    it("clears permissions on logout", () => {
        const state = reducer(signedIn(), logout());
        expect(selectPermissions({ auth: state })).toEqual([]);
    });
});
