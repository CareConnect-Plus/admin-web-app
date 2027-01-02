import { describe, expect, it } from "vitest";

import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import type { AdminUser } from "@/features/auth/types";

import reducer, {
    login,
    logout,
    selectPermissions,
    setAvatarUrl,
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

describe("authSlice photo (spec 0033 AC-3)", () => {
    const photo = (avatarUrl: string | null, userId = user.id) =>
        setAvatarUrl({ userId, avatarUrl });

    it("replaces only the photo, and can remove it", () => {
        const before = signedIn();
        const changed = reducer(before, photo("https://x.test/new.png"));
        expect(changed.user).toEqual({
            ...before.user,
            avatarUrl: "https://x.test/new.png",
        });
        expect(reducer(changed, photo(null)).user?.avatarUrl).toBeNull();
    });

    it("ignores a late answer after signing out, or for another admin", () => {
        const late = photo("https://x.test/new.png");
        expect(reducer(signedOut(), late)).toEqual(signedOut());
        const other = photo("https://x.test/new.png", "someone-else");
        const before = signedIn();
        expect(reducer(before, other)).toEqual(before);
    });
});
