import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Avatar } from "@/components/ui/avatar";

import { AvatarStack } from "./avatar-stack";

// covers: spec 0007 AC-3 (avatars with initials fallback and a "+N" chip on
// the role cards; one spoken summary instead of each avatar)

const people = [
    { fullName: "Seun Adesanya" },
    { fullName: "Ola Rotimi" },
    { fullName: "Bisi Ade" },
    { fullName: "Halima Sani" },
];

describe("Avatar", () => {
    it("shows the first letters of the first two words, upper case", () => {
        render(<Avatar name="ada  obi eze" decorative />);

        expect(screen.getByText("AO")).toBeInTheDocument();
    });

    it("shows a single initial for a one word name", () => {
        render(<Avatar name="Cher" decorative />);

        expect(screen.getByText("C")).toBeInTheDocument();
    });

    it("shows ? for a blank name", () => {
        render(<Avatar name="   " decorative />);

        expect(screen.getByText("?")).toBeInTheDocument();
    });

    it("says the full name to screen readers when it is not decorative", () => {
        render(<Avatar name="Seun Adesanya" />);

        expect(screen.getByText("Seun Adesanya")).toHaveClass("sr-only");
        expect(screen.getByText("SA")).toHaveAttribute("aria-hidden", "true");
    });
});

describe("AvatarStack", () => {
    it("shows 3 avatars and +N for the rest", () => {
        const { container } = render(
            <AvatarStack people={people.slice(0, 3)} total={4} />,
        );

        expect(screen.getByText("SA")).toBeInTheDocument();
        expect(screen.getByText("OR")).toBeInTheDocument();
        expect(screen.getByText("BA")).toBeInTheDocument();
        expect(screen.getByText("+1")).toBeInTheDocument();
        expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(
            3,
        );
    });

    it("never shows more than max avatars, counting the rest in the chip", () => {
        render(<AvatarStack people={people} total={6} max={2} />);

        expect(screen.queryByText("BA")).not.toBeInTheDocument();
        expect(screen.getByText("+4")).toBeInTheDocument();
    });

    it("shows no chip when everyone is shown", () => {
        render(<AvatarStack people={people.slice(0, 2)} total={2} />);

        expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
    });

    it("reads one sentence with 'and N more' when some are hidden", () => {
        render(<AvatarStack people={people.slice(0, 3)} total={5} />);

        expect(
            screen.getByText("Seun Adesanya, Ola Rotimi, Bisi Ade and 2 more"),
        ).toHaveClass("sr-only");
    });

    it("joins the last two names with 'and' when everyone is shown", () => {
        render(<AvatarStack people={people.slice(0, 3)} total={3} />);

        expect(
            screen.getByText("Seun Adesanya, Ola Rotimi and Bisi Ade"),
        ).toBeInTheDocument();
    });

    it("reads a lone name as itself", () => {
        render(<AvatarStack people={people.slice(0, 1)} total={1} />);

        expect(screen.getByText("Seun Adesanya")).toHaveClass("sr-only");
    });

    it("hides each avatar and the chip from assistive tech", () => {
        render(<AvatarStack people={people.slice(0, 3)} total={4} />);

        expect(screen.getByText("+1")).toHaveAttribute("aria-hidden", "true");
        expect(
            screen.getByText("SA").closest('[data-slot="avatar"]'),
        ).toHaveAttribute("aria-hidden", "true");
    });
});
