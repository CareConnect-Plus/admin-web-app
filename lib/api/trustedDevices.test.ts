import { describe, expect, it } from "vitest";

import {
    forgetTrustedDevice,
    getTrustedDevice,
    saveTrustedDevice,
} from "@/lib/api/trustedDevices";

// covers: spec 0006 AC-9 (trusted device tokens per lowercased email, expired
// entries dropped when read). The login round trip is in authApi.test.ts.

const FUTURE = "2099-01-01T00:00:00Z";
const PAST = "2000-01-01T00:00:00Z";
const stored = () => window.localStorage.getItem("cc.trustedDevices");

describe("trusted devices", () => {
    it("saves under the lowercased, trimmed email", () => {
        saveTrustedDevice("  Platform@CareConnect.TEST ", "tok", FUTURE);

        expect(JSON.parse(stored() ?? "{}")).toEqual({
            "platform@careconnect.test": { token: "tok", expiresAt: FUTURE },
        });
    });

    it("finds the token whatever case the email is typed in", () => {
        saveTrustedDevice("platform@careconnect.test", "tok", FUTURE);

        expect(getTrustedDevice("PLATFORM@careconnect.test")).toBe("tok");
    });

    it("keeps one token per email", () => {
        saveTrustedDevice("a@x.test", "a-token", FUTURE);
        saveTrustedDevice("b@x.test", "b-token", FUTURE);

        expect(getTrustedDevice("a@x.test")).toBe("a-token");
        expect(getTrustedDevice("b@x.test")).toBe("b-token");
    });

    it("replaces the token when the same email saves again", () => {
        saveTrustedDevice("a@x.test", "old", FUTURE);
        saveTrustedDevice("A@x.test", "new", FUTURE);

        expect(getTrustedDevice("a@x.test")).toBe("new");
    });

    it("returns null for an email with no token", () => {
        expect(getTrustedDevice("nobody@x.test")).toBeNull();
    });

    it("drops an expired entry when read and removes the key once empty", () => {
        window.localStorage.setItem(
            "cc.trustedDevices",
            JSON.stringify({ "a@x.test": { token: "old", expiresAt: PAST } }),
        );

        expect(getTrustedDevice("a@x.test")).toBeNull();
        expect(stored()).toBeNull();
    });

    it("keeps live entries when it drops an expired one", () => {
        window.localStorage.setItem(
            "cc.trustedDevices",
            JSON.stringify({
                "a@x.test": { token: "old", expiresAt: PAST },
                "b@x.test": { token: "live", expiresAt: FUTURE },
            }),
        );

        expect(getTrustedDevice("b@x.test")).toBe("live");
        expect(Object.keys(JSON.parse(stored() ?? "{}"))).toEqual(["b@x.test"]);
    });

    it.each([
        ["corrupt JSON", "{oops"],
        ["a non object", "42"],
        ["an entry without a token", JSON.stringify({ "a@x.test": {} })],
    ])("treats %s as no token", (_label, raw) => {
        window.localStorage.setItem("cc.trustedDevices", raw);

        expect(getTrustedDevice("a@x.test")).toBeNull();
    });

    it("does not let an inherited key like constructor look like a token", () => {
        expect(getTrustedDevice("constructor")).toBeNull();
    });

    it("forgets only the named email", () => {
        saveTrustedDevice("a@x.test", "a-token", FUTURE);
        saveTrustedDevice("b@x.test", "b-token", FUTURE);

        forgetTrustedDevice("A@X.test");

        expect(getTrustedDevice("a@x.test")).toBeNull();
        expect(getTrustedDevice("b@x.test")).toBe("b-token");
    });

    it("does nothing when forgetting an email it never saved", () => {
        forgetTrustedDevice("nobody@x.test");

        expect(stored()).toBeNull();
    });
});
