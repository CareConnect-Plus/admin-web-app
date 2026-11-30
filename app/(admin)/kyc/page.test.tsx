import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import KycPage, { metadata } from "./page";

// covers: AC-17 (the /kyc placeholder page)

describe("KYC placeholder page", () => {
    it("has the tab title KYC queue", () => {
        expect(metadata.title).toBe("KYC queue");
    });

    it("renders one h1, KYC queue", () => {
        render(<KycPage />);
        const headings = screen.getAllByRole("heading", { level: 1 });
        expect(headings).toHaveLength(1);
        expect(headings[0]).toHaveTextContent("KYC queue");
    });
});
