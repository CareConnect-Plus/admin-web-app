import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { login, logout } from "@/features/auth/reducer/authSlice";
import { SafeguardingDetailScreen } from "@/features/communication/components/safeguarding/SafeguardingDetailScreen";
import { SafeguardingScreen } from "@/features/communication/components/safeguarding/SafeguardingScreen";
import { TestProviders } from "@/lib/test/TestProviders";
import { notify } from "@/lib/notify";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { store } from "@/redux/store";

// covers: spec 0015 (Safeguarding Logs list, banner, figures, tabs, cards,
// empty state; the detail's review, resolve and read only states; Resolve
// only for Clinical Management write)

function renderScreen(
    screenEl: React.ReactNode,
    email = "clinical@careconnect.test",
    search = "",
) {
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <TestProviders store={store}>{screenEl}</TestProviders>
        </NuqsTestingAdapter>,
    );
}

afterEach(() => {
    cleanup();
    store.dispatch(logout());
    vi.restoreAllMocks();
});

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).parentElement!;

describe("SafeguardingScreen", () => {
    it("shows the overdue banner and the status totals from the flags", () => {
        renderScreen(<SafeguardingScreen />);

        expect(
            screen.getByRole("heading", { name: "Safeguarding Logs" }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                "3 unresolved flags exceeded the 48-hour threshold",
            ),
        ).toBeInTheDocument();
        expect(figure("Total flags")).toHaveTextContent("13");
        expect(figure("Open")).toHaveTextContent("4");
        expect(figure("Under review")).toHaveTextContent("3");
        expect(figure("Resolved")).toHaveTextContent("6");
    });

    it("shows six cards a page with source, flagged by and the overdue badge", () => {
        renderScreen(<SafeguardingScreen />);

        const cards = screen.getAllByRole("link", { name: /SG-000/ });
        expect(cards).toHaveLength(6);
        const amara = screen.getByRole("link", {
            name: "Amara Okafor, SG-00043, Open",
        });
        expect(amara).toHaveAttribute(
            "href",
            "/communication/safeguarding/SG-00043",
        );
        expect(amara).toHaveTextContent("Overdue 3 days");
        expect(amara).toHaveTextContent("INC-00127");
        expect(amara).toHaveTextContent("Tolu Adeyemi");
        expect(
            screen.getByRole("link", { name: "Ibrahim Bello, SG-00044, Open" }),
        ).not.toHaveTextContent("Overdue");
    });

    it("filters by tab, in the Figma order", async () => {
        const user = userEvent.setup();
        renderScreen(<SafeguardingScreen />);

        const tabs = screen.getByRole("tablist", {
            name: "Safeguarding flags status",
        });
        expect(
            within(tabs)
                .getAllByRole("tab")
                .map(t => t.textContent),
        ).toEqual(["All", "Open", "Resolved", "Under review"]);
        await user.click(within(tabs).getByRole("tab", { name: "Resolved" }));
        await user.keyboard("{Enter}");
        const cards = screen.getAllByRole("link", { name: /SG-000/ });
        expect(
            cards.every(c =>
                c.getAttribute("aria-label")!.endsWith("Resolved"),
            ),
        ).toBe(true);
    });

    it("shows the Figma empty state with no flags", () => {
        renderScreen(<SafeguardingScreen flags={[]} />);

        expect(
            screen.getByText("No safeguarding flags yet"),
        ).toBeInTheDocument();
        expect(figure("Total flags")).toHaveTextContent("0");
        expect(
            screen.queryByText(/exceeded the 48-hour threshold/),
        ).not.toBeInTheDocument();
    });
});

describe("SafeguardingDetailScreen", () => {
    it("shows an open flag with Resolve Flag greyed out until a note is written", async () => {
        const user = userEvent.setup();
        renderScreen(<SafeguardingDetailScreen flagRef="SG-00042" />);

        expect(
            screen.getByRole("heading", { level: 1, name: /SG-00042/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /Grace Eze · Patient · Flagged 5 Dec 2026 at 08:42/,
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("Incident · INC-00126")).toBeInTheDocument();
        expect(screen.getByText("Not started")).toBeInTheDocument();
        expect(
            screen.getByText("48-hour threshold exceeded · Alert sent"),
        ).toBeInTheDocument();

        const resolve = screen.getByRole("button", { name: "Resolve Flag" });
        expect(resolve).toHaveAttribute("aria-disabled", "true");

        await user.type(
            screen.getByLabelText(/Review Note/),
            "Reviewed with the care team.",
        );
        expect(
            screen.getByRole("button", { name: "Resolve Flag" }),
        ).not.toHaveAttribute("aria-disabled");
    });

    it("marks the flag under review, then resolves it with the Figma toast", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success");
        renderScreen(<SafeguardingDetailScreen flagRef="SG-00042" />);

        await user.click(
            screen.getByRole("checkbox", { name: "Mark as Under Review" }),
        );
        expect(
            await screen.findByText("Marked under review by Dr Helen Adeyemi"),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Cancel" }),
        ).toBeInTheDocument();

        await user.type(
            screen.getByLabelText(/Review Note/),
            "Reviewed the concern with the care team; actions recorded.",
        );
        await user.click(screen.getByRole("button", { name: "Resolve Flag" }));

        expect(
            await screen.findByText("Resolved by Dr Helen Adeyemi"),
        ).toBeInTheDocument();
        expect(success).toHaveBeenLastCalledWith(
            "Flag resolved successfully",
            expect.stringMatching(
                /^Resolved by Dr Helen Adeyemi on .+ at \d\d:\d\d\. This record is retained permanently\.$/,
            ),
        );
        expect(
            screen.queryByRole("button", { name: "Resolve Flag" }),
        ).not.toBeInTheDocument();
        expect(
            screen.getByText(
                "Reviewed the concern with the care team; actions recorded.",
            ),
        ).toBeInTheDocument();
    });

    it("asks for a longer note before resolving", async () => {
        const user = userEvent.setup();
        renderScreen(<SafeguardingDetailScreen flagRef="SG-00044" />);

        await user.type(screen.getByLabelText(/Review Note/), "Too short");
        await user.click(screen.getByRole("button", { name: "Resolve Flag" }));
        expect(
            await screen.findByText("Write at least 20 characters"),
        ).toBeInTheDocument();
    });

    it("shows a resolved flag read only", () => {
        renderScreen(<SafeguardingDetailScreen flagRef="SG-00046" />);

        expect(
            screen.queryByRole("button", { name: "Resolve Flag" }),
        ).not.toBeInTheDocument();
        expect(
            screen.getAllByText("Dr Helen Adeyemi · Clinical Manager"),
        ).toHaveLength(2);
    });

    it("hides review and resolve from an admin without Clinical Management write", () => {
        renderScreen(
            <SafeguardingDetailScreen flagRef="SG-00042" />,
            "support@careconnect.test",
        );

        expect(
            screen.getByRole("heading", { name: "Flag details" }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("heading", { name: "Review and resolve" }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("checkbox", { name: "Mark as Under Review" }),
        ).not.toBeInTheDocument();
    });
});
