import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import NotFound, { metadata } from "@/app/not-found";

// covers: spec 0004 AC-20 (branded not found page outside the shell)

describe("not found page", () => {
    it("says the page was not found, with one h1", () => {
        render(<NotFound />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(
            screen.getByRole("heading", { level: 1, name: "Page not found" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "The page you are looking for does not exist or has moved.",
            ),
        ).toBeInTheDocument();
    });

    it("links back to the dashboard", () => {
        render(<NotFound />);
        expect(
            screen.getByRole("link", { name: "Go to dashboard" }),
        ).toHaveAttribute("href", "/");
    });

    it("shows the brand logo", () => {
        render(<NotFound />);
        expect(
            screen.getByRole("img", { name: "CareConnect" }),
        ).toBeInTheDocument();
    });

    it("renders outside the shell, with no sidebar or header", () => {
        render(<NotFound />);
        expect(
            screen.queryByRole("navigation", { name: "Main" }),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    });

    it("titles the browser tab", () => {
        expect(metadata.title).toBe("Page not found | CareConnect Admin");
    });
});
