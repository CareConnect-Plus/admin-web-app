import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { login, logout } from "@/features/auth/reducer/authSlice";
import { VisitDetailScreen } from "@/features/visits/components/detail/VisitDetailScreen";
import { VisitsScreen } from "@/features/visits/components/list/VisitsScreen";
import { LiveVisitMapScreen } from "@/features/visits/components/map/LiveVisitMapScreen";
import { VisitPin } from "@/features/visits/components/map/VisitPin";
import { LIVE_VISITS_STUB } from "@/features/visits/stubs/visits";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { store } from "@/redux/store";

// covers: spec 0017 (AC-2 to AC-9). jsdom has no WebGL, so the live map shows
// its plain list; the pins are tested on their own.

vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    notFound: () => {
        throw new Error("NOT_FOUND");
    },
}));

function renderScreen(
    screenEl: React.ReactNode,
    { email = "anyone@careconnect.test", search = "" } = {},
) {
    store.dispatch(login(stubAdminUser(email)));
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <TestProviders store={store}>{screenEl}</TestProviders>
        </NuqsTestingAdapter>,
    );
}

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
    cleanup();
    store.dispatch(logout());
    vi.useRealTimers();
    vi.restoreAllMocks();
});

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).parentElement!;
const field = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const bodyRows = () => screen.getAllByRole("row").slice(1);

describe("VisitsScreen", () => {
    it("counts the visits by status", () => {
        renderScreen(<VisitsScreen />);

        expect(figure("Total visits")).toHaveTextContent("20");
        expect(figure("Completed visits")).toHaveTextContent("6");
        expect(figure("Upcoming visits")).toHaveTextContent("4");
        expect(figure("Missed visits")).toHaveTextContent("2");
    });

    it("links each row to its visit, six a page", () => {
        renderScreen(<VisitsScreen />);

        expect(bodyRows()).toHaveLength(6);
        expect(
            within(bodyRows()[0]).getByRole("link", { name: /Amina Okafor/ }),
        ).toHaveAttribute("href", "/visits/VIS-00167");
    });

    it("filters by tab, and shows no duration for a missed visit", async () => {
        renderScreen(<VisitsScreen />);
        await userEvent.click(screen.getByRole("tab", { name: "Missed" }));

        expect(bodyRows()).toHaveLength(2);
        expect(bodyRows()[0]).toHaveTextContent("Did not take place");
    });

    it("shows the empty state with no visits", () => {
        renderScreen(<VisitsScreen visits={[]} />);

        expect(screen.getByText("No visits yet")).toBeInTheDocument();
        expect(figure("Total visits")).toHaveTextContent("0");
    });
});

describe("VisitDetailScreen", () => {
    it("shows a completed visit's record", () => {
        renderScreen(<VisitDetailScreen visitRef="VIS-00156" />);

        expect(
            screen.getByRole("heading", { level: 1, name: "Visit VIS-00156" }),
        ).toBeInTheDocument();
        expect(field("Actual start time")).toHaveTextContent("09:03");
        expect(field("Actual duration")).toHaveTextContent("60 mins");
        expect(field("Check-in latitude, longitude")).toHaveTextContent(
            "6.52441° N, 3.37921° E",
        );
        expect(field("Satisfaction rating")).toHaveTextContent("4.0");
        expect(screen.getByText("Patient feedback")).toBeInTheDocument();
        expect(screen.queryByText("Not checked-in")).not.toBeInTheDocument();
    });

    it("shows an active visit as started but not ended", () => {
        renderScreen(<VisitDetailScreen visitRef="VIS-00161" />);

        expect(field("Actual start time")).toHaveTextContent("10:00");
        expect(field("Actual end time")).toHaveTextContent("Not ended");
        expect(field("eMAR completion")).toHaveTextContent("Pending");
        expect(field("Satisfaction rating")).toHaveTextContent("No rating yet");
    });

    it.each([
        ["VIS-00157", "overdue", "Pending"],
        ["VIS-00167", "upcoming", "Not yet"],
    ])("flags %s (%s) as not checked in", (ref, _status, emar) => {
        renderScreen(<VisitDetailScreen visitRef={ref} />);

        expect(screen.getByText("Not checked-in")).toBeInTheDocument();
        expect(field("eMAR completion")).toHaveTextContent(emar);
        expect(screen.getByText("No note yet")).toBeInTheDocument();
    });

    it("does not expect a check in for a canceled visit", () => {
        renderScreen(<VisitDetailScreen visitRef="VIS-00151" />);
        expect(screen.queryByText("Not checked-in")).not.toBeInTheDocument();
    });

    it("sends an unknown reference to not found", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() =>
            renderScreen(<VisitDetailScreen visitRef="VIS-99999" />),
        ).toThrow("NOT_FOUND");
    });
});

describe("LiveVisitMapScreen", () => {
    const pin = (name: RegExp) => screen.getByRole("button", { name });

    it("counts a liveness concern apart from checked in", () => {
        renderScreen(<LiveVisitMapScreen />);

        expect(figure("Active visits")).toHaveTextContent("6");
        expect(figure("Checked in")).toHaveTextContent("3");
        expect(figure("Checked out")).toHaveTextContent("2");
        expect(figure("Liveness concern")).toHaveTextContent("1");
        expect(
            screen.getByText("6 of 6 visits · Updated 10:32:00"),
        ).toBeInTheDocument();
    });

    it("opens a visit that needs attention, then closes back to its pin", async () => {
        renderScreen(<LiveVisitMapScreen />);
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();

        await userEvent.click(pin(/Sarah Eze/));
        const panel = screen.getByRole("region", { name: "Visit details" });
        expect(
            within(panel).getByText("Liveness check needs attention"),
        ).toBeInTheDocument();
        expect(within(panel).getByText("32m 00s")).toBeInTheDocument();
        expect(
            within(panel).getByRole("link", { name: "VIS-00161" }),
        ).toHaveAttribute("href", "/visits/VIS-00161");

        await userEvent.click(
            screen.getByRole("button", { name: "Close visit details" }),
        );
        expect(pin(/Sarah Eze/)).toHaveFocus();
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();
    });

    it("explains a checked out visit with no GPS", async () => {
        renderScreen(<LiveVisitMapScreen />);
        await userEvent.click(pin(/Gbemi Olatunde/));

        const panel = screen.getByRole("region", { name: "Visit details" });
        expect(within(panel).getByText("Checked out")).toBeInTheDocument();
        expect(within(panel).getByText("1h 06m 00s")).toBeInTheDocument();
        expect(
            within(panel).getByText(
                "GPS unavailable · Showing patient address",
            ),
        ).toBeInTheDocument();
    });

    it("narrows to an area and drops a selection it hides", async () => {
        renderScreen(<LiveVisitMapScreen />);
        await userEvent.click(pin(/Sarah Eze/));
        await userEvent.click(screen.getByRole("combobox", { name: "Area" }));
        await userEvent.click(
            await screen.findByRole("option", { name: "Opebi" }),
        );

        expect(screen.getByText(/^2 of 6 visits/)).toBeInTheDocument();
        expect(screen.queryByText("Sarah Eze")).not.toBeInTheDocument();
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();
        expect(figure("Active visits")).toHaveTextContent("6");
    });

    it("shows the empty panel with no active visits", () => {
        renderScreen(<LiveVisitMapScreen visits={[]} />);

        expect(screen.getByText("No active visits")).toBeInTheDocument();
        expect(screen.getByText(/^0 active visits/)).toBeInTheDocument();
    });

    it("moves on every 30 seconds, and on Refresh", async () => {
        vi.useFakeTimers();
        renderScreen(<LiveVisitMapScreen />);

        await act(() => vi.advanceTimersByTimeAsync(30_000));
        expect(screen.getByText(/Updated 10:32:30/)).toBeInTheDocument();

        await act(() => vi.advanceTimersByTimeAsync(5_000));
        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
        await act(() => vi.advanceTimersByTimeAsync(1_000));
        expect(screen.getByText(/Updated 10:32:35/)).toBeInTheDocument();
    });

    it("hides Contact Carer without write access", async () => {
        renderScreen(<LiveVisitMapScreen />, {
            email: "readonly@careconnect.test",
        });
        await userEvent.click(pin(/Daniel Obi/));

        expect(screen.getByText("Liveness check verified")).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Contact Carer" }),
        ).not.toBeInTheDocument();
    });
});

describe("VisitPin", () => {
    it("is one button that names the carer, patient and warning", async () => {
        const onSelect = vi.fn();
        const sarah = LIVE_VISITS_STUB.find(v => v.carer.name === "Sarah Eze")!;
        render(
            <VisitPin
                visit={sarah}
                selected
                side="right"
                compact={false}
                onSelect={onSelect}
            />,
        );

        const button = screen.getByRole("button", {
            name: /Sarah Eze.*Amina Okafor.*Liveness concern/,
            pressed: true,
        });
        await userEvent.click(button);
        expect(onSelect).toHaveBeenCalledOnce();
    });
});
