import * as React from "react";
import { render, screen, within } from "@testing-library/react";
import { SettingsIcon } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { Breadcrumb } from "./breadcrumb";
import { PageHeader } from "./page-header";

vi.mock("next/link", () => ({
    default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
}));

describe("PageHeader", () => {
    it("puts the title addon beside the only h1", () => {
        render(
            <PageHeader
                title="Operations Admin"
                titleAddon={<span>Active</span>}
            />,
        );

        const heading = screen.getByRole("heading", { level: 1 });
        expect(heading).toHaveTextContent("Operations Admin");
        expect(heading).not.toHaveTextContent("Active");
        expect(heading.parentElement).toContainElement(
            screen.getByText("Active"),
        );
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });

    it("renders a plain h1 with no addon", () => {
        render(<PageHeader title="Roles" />);

        expect(
            screen.getByRole("heading", { level: 1, name: "Roles" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1 })).not.toHaveAttribute(
            "tabindex",
        );
    });

    it.each([undefined, <span key="addon">Active</span>])(
        "lets a dialog send focus to the h1 through titleRef",
        titleAddon => {
            const titleRef = React.createRef<HTMLHeadingElement>();
            render(
                <PageHeader
                    title="Roles"
                    titleAddon={titleAddon}
                    titleRef={titleRef}
                />,
            );

            titleRef.current?.focus();
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
        },
    );
});

describe("Breadcrumb", () => {
    it("shows an icon crumb but keeps its label for screen readers", () => {
        const { container } = render(
            <Breadcrumb
                items={[
                    {
                        label: "Settings",
                        href: "/settings",
                        icon: SettingsIcon,
                    },
                    { label: "Roles", href: "/roles" },
                    { label: "Create role" },
                ]}
            />,
        );

        const settings = screen.getByRole("link", { name: "Settings" });
        expect(settings).toHaveAttribute("href", "/settings");
        expect(within(settings).getByText("Settings")).toHaveClass("sr-only");
        expect(settings.querySelector("svg")).toHaveAttribute(
            "aria-hidden",
            "true",
        );
        expect(screen.getByRole("link", { name: "Roles" })).toBeInTheDocument();
        expect(container.querySelectorAll("a svg")).toHaveLength(1);
    });

    it("keeps the label on an icon crumb that is the current page", () => {
        render(
            <Breadcrumb items={[{ label: "Settings", icon: SettingsIcon }]} />,
        );

        const current = screen.getByText("Settings").parentElement;
        expect(current).toHaveAttribute("aria-current", "page");
        expect(screen.getByText("Settings")).toHaveClass("sr-only");
    });
});
