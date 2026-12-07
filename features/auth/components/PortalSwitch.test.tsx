import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PortalSwitch, portalSwitchHref } from "./PortalSwitch";

// covers: spec 0002 AC-1a (the portal switch copy, target, and next handling)

describe("PortalSwitch", () => {
    it("links the organisation sign in to the platform console", () => {
        render(<PortalSwitch portal="TENANT" next={null} />);
        expect(screen.getByText(/Platform admin\?/)).toBeInTheDocument();
        expect(
            screen.getByRole("link", {
                name: "Sign in to the platform console",
            }),
        ).toHaveAttribute("href", "/platform/sign-in");
    });

    it("links the platform sign in to the organisation sign in", () => {
        render(<PortalSwitch portal="PLATFORM" next={null} />);
        expect(screen.getByText(/Organisation admin\?/)).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Sign in to your organisation" }),
        ).toHaveAttribute("href", "/sign-in");
    });
});

describe("portalSwitchHref", () => {
    it("keeps next, encoded once", () => {
        expect(portalSwitchHref("TENANT", "/settings")).toBe(
            "/platform/sign-in?next=%2Fsettings",
        );
        expect(portalSwitchHref("PLATFORM", "/kyc?tab=pending&page=2")).toBe(
            "/sign-in?next=%2Fkyc%3Ftab%3Dpending%26page%3D2",
        );
    });

    it("encodes the decoded next once, never twice", () => {
        // The value from useSearchParams is already decoded; one encode
        // brings it back to the form it had in the address bar.
        const fromAddressBar = new URLSearchParams(
            "next=%2Froles%3Fq%3Da%20b",
        ).get("next");
        expect(portalSwitchHref("TENANT", fromAddressBar)).toBe(
            "/platform/sign-in?next=%2Froles%3Fq%3Da+b",
        );
    });

    // Security: the link always targets our own sign in route; a hostile
    // next rides only as an encoded value, and resolvePostSignInPath judges
    // it after sign in (AC-16).
    it("keeps a hostile next inside the query of our own route", () => {
        for (const next of [
            "https://evil.example",
            "//evil.example",
            "/a?next=https://evil.example",
        ]) {
            const href = portalSwitchHref("TENANT", next);
            const url = new URL(href, "http://localhost");
            expect(url.origin).toBe("http://localhost");
            expect(url.pathname).toBe("/platform/sign-in");
            expect(url.searchParams.get("next")).toBe(next);
            expect([...url.searchParams.keys()]).toEqual(["next"]);
        }
    });

    it("adds no query for a missing or empty next", () => {
        expect(portalSwitchHref("TENANT", null)).toBe("/platform/sign-in");
        expect(portalSwitchHref("PLATFORM", "")).toBe("/sign-in");
    });
});
