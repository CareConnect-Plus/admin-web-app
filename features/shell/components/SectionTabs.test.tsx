import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PERMISSIONS } from "@/features/permissions/types";
import type { Permission } from "@/features/permissions/types";
import { UsersIcon } from "@/features/shell/icons";
import { buildVisibleNav, type VisibleNavEntry } from "@/features/shell/nav";

import { SectionTabs } from "./SectionTabs";

// covers: spec 0004 AC-19 (links to the active section's pages, never a
// tablist; nothing for Settings, a plain link, or a one page section)

function entry(
    label: string,
    permissions: readonly Permission[],
): VisibleNavEntry {
    const found = buildVisibleNav("TENANT", permissions).find(
        e => e.label === label,
    );
    if (!found) throw new Error(`${label} is not visible`);
    return found;
}

const SUPER = PERMISSIONS;

// No sidebar entry is a tabbed section since spec 0031, so this builds one.
const SECTION: VisibleNavEntry = {
    kind: "section",
    label: "Care team",
    icon: UsersIcon,
    href: "/kyc",
    children: [
        { label: "KYC", href: "/kyc" },
        { label: "Users", href: "/users" },
        { label: "Supervisors", href: "/supervisors" },
    ],
};

describe("SectionTabs", () => {
    it("lists each visible page of the active section as a link", () => {
        render(<SectionTabs activeEntry={SECTION} activeHref="/kyc" />);
        const tabs = screen.getByRole("navigation", {
            name: "Care team pages",
        });
        const links = within(tabs).getAllByRole("link");
        expect(links.map(link => link.textContent)).toEqual([
            "KYC",
            "Users",
            "Supervisors",
        ]);
        expect(links.map(link => link.getAttribute("href"))).toEqual([
            "/kyc",
            "/users",
            "/supervisors",
        ]);
    });

    it("marks only the current page", () => {
        render(<SectionTabs activeEntry={SECTION} activeHref="/users" />);
        expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(screen.getByRole("link", { name: "KYC" })).not.toHaveAttribute(
            "aria-current",
        );
        expect(
            screen.getByRole("link", { name: "Supervisors" }),
        ).not.toHaveAttribute("aria-current");
    });

    it("is navigation, not a tablist", () => {
        render(<SectionTabs activeEntry={SECTION} activeHref="/kyc" />);
        expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
        expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    it("renders nothing for the Settings group", () => {
        const { container } = render(
            <SectionTabs
                activeEntry={entry("Settings", SUPER)}
                activeHref="/settings/staff"
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing for a plain link like Dashboard", () => {
        const { container } = render(
            <SectionTabs
                activeEntry={entry("Dashboard", SUPER)}
                activeHref="/"
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing for a section with only one visible page", () => {
        const { container } = render(
            <SectionTabs
                activeEntry={{
                    ...SECTION,
                    children: SECTION.children.slice(0, 1),
                }}
                activeHref="/kyc"
            />,
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing when no entry is active", () => {
        const { container } = render(
            <SectionTabs activeEntry={null} activeHref={null} />,
        );
        expect(container).toBeEmptyDOMElement();
    });
});
