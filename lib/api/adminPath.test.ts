import { configureStore } from "@reduxjs/toolkit";
import { describe, expect, it } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { adminPath } from "@/lib/api/adminPath";
import { apiUrl } from "@/lib/api/url";

// covers: spec 0006 AC-14 (portal scoped call paths)

function storeFor(email: string | null) {
    const store = configureStore({ reducer: { auth: authReducer } });
    if (email) store.dispatch(login(stubAdminUser(email)));
    return store;
}

describe("adminPath", () => {
    it("uses /sys for a PLATFORM admin", () => {
        const store = storeFor("platform@careconnect.test");

        expect(adminPath("/roles", store.getState)).toBe(
            "/api/v1/admin/sys/roles",
        );
    });

    it("uses /tenant for a TENANT admin", () => {
        const store = storeFor("kyc@careconnect.test");

        expect(adminPath("/roles", store.getState)).toBe(
            "/api/v1/admin/tenant/roles",
        );
    });

    it("adds the leading slash when the path has none", () => {
        const store = storeFor("kyc@careconnect.test");

        expect(adminPath("roles/1", store.getState)).toBe(
            "/api/v1/admin/tenant/roles/1",
        );
    });

    it("throws when no one is signed in", () => {
        const store = storeFor(null);

        expect(() => adminPath("/roles", store.getState)).toThrow(
            "adminPath needs a signed in admin.",
        );
    });

    it("reads the portal at call time, not when the module loads", () => {
        const store = storeFor("platform@careconnect.test");
        const before = adminPath("/roles", store.getState);

        store.dispatch(login(stubAdminUser("kyc@careconnect.test")));

        expect(before).toContain("/sys/");
        expect(adminPath("/roles", store.getState)).toContain("/tenant/");
    });
});

describe("apiUrl", () => {
    it("joins the base URL and path with exactly one slash", () => {
        expect(apiUrl("/api/x", "http://h.test/ctx/")).toBe(
            "http://h.test/ctx/api/x",
        );
        expect(apiUrl("api/x", "http://h.test/ctx")).toBe(
            "http://h.test/ctx/api/x",
        );
        expect(apiUrl("//api/x", "http://h.test/ctx//")).toBe(
            "http://h.test/ctx/api/x",
        );
    });

    it("uses the configured base URL by default", () => {
        expect(apiUrl("/api/x")).toBe("http://api.test/admin-service/api/x");
    });
});
