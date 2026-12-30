import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Badge } from "@/components/ui/badge";

import { SectionCard } from "./section-card";

afterEach(cleanup);

describe("SectionCard", () => {
    it("shows the badge without adding it to the card's name", () => {
        render(
            <SectionCard
                title="Data Residency"
                description="Where the data is"
                badge={<Badge tone="success">Confirmed</Badge>}
            >
                Body
            </SectionCard>,
        );
        const card = screen.getByRole("region", { name: "Data Residency" });
        const badge = screen.getByText("Confirmed");
        expect(card).toContainElement(badge);
        const heading = screen.getByRole("heading", {
            level: 2,
            name: "Data Residency",
        });
        // On the title's row, not under the description.
        expect(badge.parentElement).toBe(heading.parentElement);
    });

    it("shows only the title when there is no badge", () => {
        render(<SectionCard title="Plain">Body</SectionCard>);
        const heading = screen.getByRole("heading", { name: "Plain" });
        expect(heading.parentElement?.children).toHaveLength(1);
    });
});
