import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    notFoundPage,
    READ_ONLY,
    renderPatients as renderScreen,
} from "@/features/patients/components/patients.test-utils";
import { visitsApi } from "@/features/visits/api/visitsApi";
import { VisitDetailScreen } from "@/features/visits/components/detail/VisitDetailScreen";
import { VisitsScreen } from "@/features/visits/components/list/VisitsScreen";
import { LiveVisitMapScreen } from "@/features/visits/components/map/LiveVisitMapScreen";
import { VisitPin } from "@/features/visits/components/map/VisitPin";
import type { LiveMap, MapPin } from "@/features/visits/types";
import { apiUrl } from "@/lib/api/url";
import { MOCK_CARERS } from "@/mocks/fixtures/patients";
import { mockVisitId } from "@/mocks/fixtures/visits";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

// covers: spec 0017 (AC-1 to AC-9, AC-11 to AC-13), against the mock `visits` group. jsdom has
// no WebGL, so the live map shows its plain list; the pins are tested alone.

const VISITS_URL = apiUrl("/api/v1/admin/tenant/visits");
const MAP_URL = `${VISITS_URL}/live-map`;

let requests: URL[] = [];
beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    requests = [];
    server.events.on("request:start", ({ request }) => {
        requests.push(new URL(request.url));
    });
});
afterEach(() => {
    server.events.removeAllListeners();
    vi.useRealTimers();
    vi.restoreAllMocks();
});
const searches = (url: string) =>
    requests
        .filter(({ origin, pathname }) => origin + pathname === url)
        .map(({ search }) => search);

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).parentElement!;
const field = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const bodyRows = () => screen.getAllByRole("row").slice(1);

describe("VisitsScreen", () => {
    it("shows the API's figures", async () => {
        await renderScreen(<VisitsScreen />);

        await waitFor(() =>
            expect(figure("Total visits")).toHaveTextContent("20"),
        );
        expect(figure("Completed visits")).toHaveTextContent("8");
        expect(figure("Upcoming visits")).toHaveTextContent("4");
        expect(figure("Missed visits")).toHaveTextContent("2");
    });

    it("links each row to its visit by id, six a page", async () => {
        await renderScreen(<VisitsScreen />);

        await screen.findByText("VIS-00167");
        expect(
            within(bodyRows()[0]).getByRole("link", { name: /Amina Okafor/ }),
        ).toHaveAttribute("href", `/visits/${mockVisitId(167)}`);
        expect(bodyRows()).toHaveLength(6);
        expect(screen.getByText("Page 1 of 4")).toBeInTheDocument();
    });

    it("asks the API for the tab, the dates and the page", async () => {
        const user = await renderScreen(<VisitsScreen />, {
            search: "?visits_range=2026-10-01_2026-11-30",
        });
        await screen.findByText("VIS-00156");
        await user.click(screen.getByRole("button", { name: /Next/ }));
        await screen.findByText("VIS-00148");
        await user.click(screen.getByRole("tab", { name: "Canceled" }));
        await waitFor(() => expect(bodyRows()).toHaveLength(1));

        const dates = "from=2026-10-01&to=2026-11-30";
        expect(searches(VISITS_URL)).toEqual([
            `?${dates}&page=0&size=6`,
            `?${dates}&page=1&size=6`,
            `?status=CANCELLED&${dates}&page=0&size=6`,
        ]);
    });

    it("shows one person's visits from the URL, until the filter is removed (spec 0012 AC-18)", async () => {
        const [sarah] = MOCK_CARERS;
        const user = await renderScreen(<VisitsScreen />, {
            search: `?visits_carerId=${sarah.id}`,
        });
        const chip = await screen.findByRole("button", {
            name: `Remove filter: Carer: ${sarah.name}`,
        });
        expect(searches(VISITS_URL)).toEqual([
            `?carerId=${sarah.id}&page=0&size=6`,
        ]);
        await user.click(chip);
        await waitFor(() =>
            expect(searches(VISITS_URL).at(-1)).toBe("?page=0&size=6"),
        );
        expect(
            screen.queryByRole("button", { name: /Remove filter/ }),
        ).toBeNull();
    });

    it("has an Overdue tab between Active and Completed (AC-11)", async () => {
        const user = await renderScreen(<VisitsScreen />);
        await screen.findByText("VIS-00167");
        expect(
            screen.getAllByRole("tab").map(({ textContent }) => textContent),
        ).toEqual([
            "All",
            "Upcoming",
            "Active",
            "Overdue",
            "Completed",
            "Missed",
            "Canceled",
        ]);

        await user.click(screen.getByRole("tab", { name: "Overdue" }));
        await waitFor(() => expect(bodyRows()).toHaveLength(1));
        expect(bodyRows()[0]).toHaveTextContent("VIS-00157");
        expect(searches(VISITS_URL).at(-1)).toBe(
            "?status=OVERDUE&page=0&size=6",
        );
    });

    it.each([
        ["patient name", "ADEROMOYE", 2],
        ["patient code", "PC-000125", 2],
        ["visit ID", "vis-00156", 1],
        ["carer name", "Daniel Obi", 2],
    ])("finds visits by %s (AC-12)", async (_, text, count) => {
        const user = await renderScreen(<VisitsScreen />);
        await screen.findByText("VIS-00167");
        await user.type(
            screen.getByRole("searchbox", { name: "Search visits" }),
            text,
        );
        await waitFor(() => expect(bodyRows()).toHaveLength(count));
    });

    it("searches with the tab and dates, from page 1, and keeps the text out of the URL (AC-12)", async () => {
        const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
        const user = await renderScreen(<VisitsScreen />, {
            search: "?visits_tab=completed&visits_range=2026-10-01_2026-12-31&visits_page=2",
            onUrlUpdate,
        });
        await screen.findByText("VIS-00148");
        const box = screen.getByRole("searchbox");
        await user.type(box, " sarah ");
        await waitFor(() =>
            expect(searches(VISITS_URL).at(-1)).toBe(
                "?status=COMPLETED&search=sarah&from=2026-10-01&to=2026-12-31&page=0&size=6",
            ),
        );
        await waitFor(() => expect(bodyRows()).toHaveLength(2));

        await user.type(box, "zzz");
        await user.click(await screen.findByRole("button", { name: /clear/i }));
        expect(await screen.findByText("VIS-00167")).toBeInTheDocument();
        expect(box).toHaveValue("");
        expect(onUrlUpdate).toHaveBeenCalled();
        for (const [{ queryString }] of onUrlUpdate.mock.calls)
            expect(queryString).not.toContain("sarah");
    });

    it("says nothing matches a search, not that there are no visits (AC-12)", async () => {
        const user = await renderScreen(<VisitsScreen />);
        await screen.findByText("VIS-00167");
        await user.type(screen.getByRole("searchbox"), "nobody");
        expect(
            await screen.findByText("No results match these filters"),
        ).toBeInTheDocument();
        expect(screen.queryByText("No visits yet")).not.toBeInTheDocument();
    });

    it("opens on the tab the URL names (AC-2, AC-11)", async () => {
        await renderScreen(<VisitsScreen />, { search: "?visits_tab=overdue" });
        expect(await screen.findByText("VIS-00157")).toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Overdue" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it("keeps the search when the list fails, and can try again (AC-12)", async () => {
        const user = await renderScreen(<VisitsScreen />);
        await screen.findByText("VIS-00167");
        server.use(
            http.get(
                VISITS_URL,
                () => apiError(400, "INVALID_STATUS", "Unknown."),
                { once: true },
            ),
        );
        await user.type(screen.getByRole("searchbox"), "sarah");
        await user.click(await screen.findByRole("button", { name: "Retry" }));
        await waitFor(() => expect(bodyRows()).toHaveLength(4));
        expect(screen.getByRole("searchbox")).toHaveValue("sarah");
    });

    it("gives a visit that did not happen or is not over no duration", async () => {
        await renderScreen(<VisitsScreen />, { search: "?visits_tab=missed" });
        expect(await screen.findAllByText("Did not take place")).toHaveLength(
            2,
        );
        await userEvent.click(screen.getByRole("tab", { name: "Active" }));
        expect(await screen.findAllByText("Not checked out yet")).toHaveLength(
            4,
        );
    });

    it("copes with the values the API may leave out", async () => {
        const row = { id: "v1", scheduledMinutes: 60, status: "ON_HOLD" };
        server.use(
            http.get(VISITS_URL, () =>
                HttpResponse.json({
                    items: [row],
                    page: 0,
                    size: 6,
                    totalItems: 1,
                    totalPages: 1,
                }),
            ),
        );
        await renderScreen(<VisitsScreen />);

        expect(await screen.findByText("Unnamed patient")).toBeInTheDocument();
        expect(screen.getByText("No carer assigned")).toBeInTheDocument();
        expect(screen.getByText("On hold")).toBeInTheDocument();
    });

    it("shows the empty state with no visits", async () => {
        server.use(
            http.get(VISITS_URL, () =>
                HttpResponse.json({
                    items: [],
                    page: 0,
                    size: 6,
                    totalItems: 0,
                    totalPages: 0,
                }),
            ),
        );
        await renderScreen(<VisitsScreen />);
        expect(await screen.findByText("No visits yet")).toBeInTheDocument();
    });

    it("keeps the table when the figures fail", async () => {
        server.use(
            http.get(`${VISITS_URL}/summary`, () =>
                apiError(500, "INTERNAL", "It broke."),
            ),
        );
        await renderScreen(<VisitsScreen />);
        expect(
            await screen.findByText("Could not load the visit figures"),
        ).toBeInTheDocument();
        expect(await screen.findByText("VIS-00167")).toBeInTheDocument();
    });
});

describe("VisitDetailScreen", () => {
    it("shows a completed visit's record", async () => {
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(156)} />);

        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Visit VIS-00156",
            }),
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

    it("shows an active visit as started but not ended", async () => {
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(161)} />);

        await screen.findByText("Visit timing");
        expect(field("Actual start time")).toHaveTextContent("10:00");
        expect(field("Actual end time")).toHaveTextContent("Not ended");
        expect(field("eMAR completion")).toHaveTextContent("Pending");
        expect(field("Satisfaction rating")).toHaveTextContent("No rating yet");
    });

    it.each([
        [157, "overdue", "Pending"],
        [167, "upcoming", "Not yet"],
    ])("flags VIS-00%i (%s) as not checked in", async (n, _status, emar) => {
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(n)} />);

        expect(await screen.findByText("Not checked-in")).toBeInTheDocument();
        expect(field("eMAR completion")).toHaveTextContent(emar);
        expect(screen.getByText("No note yet")).toBeInTheDocument();
    });

    it("does not expect a check in for a canceled visit", async () => {
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(151)} />);
        await screen.findByText("Visit timing");
        expect(screen.queryByText("Not checked-in")).not.toBeInTheDocument();
    });

    /** Opens VIS-00`n` with this cancel reason stored. */
    async function openWithReason(n: number, cancelReason: string | null) {
        const visit = getMockStore().visits.find(
            ({ detail }) => detail.id === mockVisitId(n),
        )!;
        visit.detail = { ...visit.detail, cancelReason };
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(n)} />);
        await screen.findByText("Visit timing");
    }

    it.each([
        ["Patient in hospital", "Patient in hospital"],
        [null, "No reason recorded"],
        ["  ", "No reason recorded"],
    ])("says why a visit was canceled: %j (AC-13)", async (reason, shown) => {
        await openWithReason(151, reason);
        expect(field("Cancel reason")).toHaveTextContent(shown);
    });

    it("shows a cancel reason only on a canceled visit (AC-13)", async () => {
        await openWithReason(156, "Left over");
        expect(screen.queryByText("Cancel reason")).not.toBeInTheDocument();
    });

    it("says when no GPS was recorded and no medication was due", async () => {
        const visit = await (async () => {
            await renderScreen(null);
            return visitsApi.detail(mockVisitId(160));
        })();
        server.use(
            http.get(`${VISITS_URL}/:id`, () =>
                HttpResponse.json({ ...visit, emarStatus: "NOT_REQUIRED" }),
            ),
        );
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(160)} />);

        expect(await screen.findByText("Not required")).toBeInTheDocument();
        expect(field("Check-in")).toHaveTextContent("09:06");
        expect(field("Check-in latitude, longitude")).toHaveTextContent(
            "No GPS recorded",
        );
    });

    it("explains every value a bare record leaves out (AC-3)", async () => {
        server.use(
            http.get(`${VISITS_URL}/:id`, () =>
                HttpResponse.json({
                    id: mockVisitId(1),
                    status: "COMPLETED",
                    scheduledMinutes: 60,
                    checkedIn: false,
                    biometricReadingsRecorded: false,
                    incidentFlagged: true,
                    patientPinCaptured: false,
                }),
            ),
        );
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(1)} />);

        expect(
            await screen.findByRole("heading", { level: 1, name: "Visit" }),
        ).toBeInTheDocument();
        expect(field("Patient")).toHaveTextContent("Unnamed patient");
        expect(field("Carer")).toHaveTextContent("No carer assigned");
        expect(field("Visit date")).toHaveTextContent("No date");
        expect(field("Scheduled start time")).toHaveTextContent(
            "Not scheduled",
        );
        expect(field("Check-in")).toHaveTextContent("Not checked in");
        expect(field("Check-out")).toHaveTextContent("Not checked out");
        expect(field("Incident flagged")).toHaveTextContent("Yes");
        expect(field("Visit note")).toHaveTextContent("No note yet");
    });

    it("shows a rating without feedback (AC-3)", async () => {
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(154)} />);
        await screen.findByText("Visit timing");
        expect(field("Satisfaction rating")).toHaveTextContent("5.0");
        expect(screen.queryByText("Patient feedback")).not.toBeInTheDocument();
    });

    it("says so when the record fails to load, and can try again (AC-3)", async () => {
        server.use(
            http.get(
                `${VISITS_URL}/:id`,
                () => apiError(500, "INTERNAL", "It broke."),
                { once: true },
            ),
        );
        const user = await renderScreen(
            <VisitDetailScreen visitId={mockVisitId(156)} />,
        );
        expect(
            await screen.findByText("We could not load this visit"),
        ).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Retry" }));
        expect(await screen.findByText("Visit timing")).toBeInTheDocument();
    });

    it("shows nothing of the visit when the API refuses access (AC-1)", async () => {
        server.use(
            http.get(`${VISITS_URL}/:id`, () =>
                apiError(403, "FORBIDDEN", "No."),
            ),
        );
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(156)} />);
        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(screen.queryByText("Visit timing")).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: "Retry" }),
        ).not.toBeInTheDocument();
    });

    it("sends an id the API cannot read to not found (AC-4)", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        server.use(
            http.get(`${VISITS_URL}/:id`, () =>
                apiError(400, "BAD_REQUEST", "Not an id."),
            ),
        );
        await renderScreen(<VisitDetailScreen visitId="not-a-visit" />);
        expect(await notFoundPage()).toBeInTheDocument();
    });

    it("sends an unknown visit to not found", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderScreen(<VisitDetailScreen visitId={mockVisitId(999)} />);
        expect(await notFoundPage()).toBeInTheDocument();
    });
});

describe("LiveVisitMapScreen", () => {
    const pin = (name: RegExp) => screen.findByRole("button", { name });
    const panel = () =>
        within(screen.getByRole("region", { name: "Visit details" }));
    /** Answers with the mock map, changed by `change`. */
    async function changeMap(change: (map: LiveMap) => LiveMap) {
        await renderScreen(null);
        const map = change(await visitsApi.liveMap());
        server.use(http.get(MAP_URL, () => HttpResponse.json(map)));
    }
    const changePin = (name: string, changes: Partial<MapPin>) =>
        changeMap(map => ({
            ...map,
            visits: map.visits.map(visit =>
                visit.carer?.name === name ? { ...visit, ...changes } : visit,
            ),
        }));

    it("counts the figures from the pins, and shows the update time", async () => {
        await renderScreen(<LiveVisitMapScreen />);

        expect(
            await screen.findByText(/^6 visits · Updated 10:32:0\d/),
        ).toBeInTheDocument();
        expect(figure("Active visits")).toHaveTextContent("4");
        expect(figure("Checked in")).toHaveTextContent("3");
        expect(figure("Checked out")).toHaveTextContent("2");
        expect(figure("Liveness concern")).toHaveTextContent("1");
    });

    it("opens a visit that needs attention, then closes back to its pin", async () => {
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Sarah Eze/));

        expect(
            panel().getByText("Liveness check needs attention"),
        ).toBeInTheDocument();
        expect(panel().getByText(/^32m 0\ds$/)).toBeInTheDocument();
        expect(panel().getByText("GPS from check in · 10:00")).toBeVisible();
        expect(
            panel().getByRole("link", { name: "VIS-00161" }),
        ).toHaveAttribute("href", `/visits/${mockVisitId(161)}`);

        await user.click(
            screen.getByRole("button", { name: "Close visit details" }),
        );
        expect(await pin(/Sarah Eze/)).toHaveFocus();
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();
    });

    it("explains a checked out visit with no GPS", async () => {
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Gbemi Olatunde/));

        expect(panel().getByText("Checked out")).toBeInTheDocument();
        expect(panel().getByText("1h 06m 00s")).toBeInTheDocument();
        expect(
            panel().getByText("GPS unavailable · Showing patient address"),
        ).toBeInTheDocument();
    });

    it("lists a visit with no location beside the map, not on it", async () => {
        await changePin("Sarah Eze", {
            locationSource: "UNAVAILABLE",
            latitude: null,
            longitude: null,
        });
        const user = await renderScreen(<LiveVisitMapScreen />);

        const list = await screen.findByRole("list", {
            name: "Visits with no location",
        });
        expect(
            within(
                screen.getByRole("region", { name: "Visit map" }),
            ).getAllByRole("listitem"),
        ).toHaveLength(5);
        await user.click(
            within(list).getByRole("button", {
                name: /Sarah Eze.*Liveness concern.*Location unavailable/,
            }),
        );
        expect(
            panel().getByText("Location unavailable · Not on the map"),
        ).toBeInTheDocument();
    });

    it.each([
        ["PENDING", "Liveness check pending"],
        ["NOT_RECORDED", "No liveness check recorded"],
    ])("does not call a %s liveness check verified", async (status, text) => {
        await changePin("Daniel Obi", { livenessStatus: status });
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Daniel Obi/));

        expect(panel().getByText(text)).toBeInTheDocument();
        expect(
            panel().queryByText("Liveness check verified"),
        ).not.toBeInTheDocument();
    });

    it("filters an area on screen and drops a selection it hides", async () => {
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Sarah Eze/));
        await user.click(screen.getByRole("combobox", { name: "Area" }));
        await user.click(await screen.findByRole("option", { name: "Opebi" }));

        expect(await screen.findByText(/^2 visits ·/)).toBeInTheDocument();
        expect(figure("Active visits")).toHaveTextContent("2");
        expect(figure("Checked out")).toHaveTextContent("0");
        expect(screen.queryByText("Sarah Eze")).not.toBeInTheDocument();
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();
        expect(searches(MAP_URL)).toEqual([""]);
    });

    it("counts a checked out visit once, whatever its last check said", async () => {
        await changePin("Gbemi Olatunde", {
            livenessStatus: "NEEDS_ATTENTION",
        });
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Gbemi Olatunde/));

        expect(figure("Checked out")).toHaveTextContent("2");
        expect(figure("Liveness concern")).toHaveTextContent("1");
        expect(
            panel().getByText("Checked out without a verified liveness check"),
        ).toBeInTheDocument();
    });

    it("shows the empty panel with no visits", async () => {
        await changeMap(map => ({ ...map, visits: [], areas: [] }));
        await renderScreen(<LiveVisitMapScreen />);

        expect(
            await screen.findByText("No visits to show"),
        ).toBeInTheDocument();
        expect(screen.getByText(/^0 visits/)).toBeInTheDocument();
    });

    it("links Contact Carer to the carer's phone", async () => {
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Daniel Obi/));

        expect(
            panel().getByRole("link", { name: "Contact Carer" }),
        ).toHaveAttribute("href", "tel:+2348101234567");
        expect(panel().getByText("+234 810 123 4567")).toBeInTheDocument();
    });

    it("says when the carer has no phone number", async () => {
        await changePin("Daniel Obi", { carerPhone: null });
        const user = await renderScreen(<LiveVisitMapScreen />);
        await user.click(await pin(/Daniel Obi/));

        expect(
            panel().getByText("No phone number is recorded for this carer."),
        ).toBeInTheDocument();
        expect(
            panel().queryByRole("link", { name: "Contact Carer" }),
        ).not.toBeInTheDocument();
    });

    it("hides Contact Carer without write access", async () => {
        const user = await renderScreen(<LiveVisitMapScreen />, {
            email: READ_ONLY,
        });
        await user.click(await pin(/Daniel Obi/));

        expect(
            panel().getByText("Liveness check verified"),
        ).toBeInTheDocument();
        expect(panel().queryByText("Contact Carer")).not.toBeInTheDocument();
        expect(panel().queryByText(/\+234/)).not.toBeInTheDocument();
    });

    describe("while the page stays open", () => {
        beforeEach(() => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
        });
        const pass = (seconds: number) =>
            act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

        it("refreshes every 30 seconds, and on Refresh", async () => {
            await renderScreen(<LiveVisitMapScreen />);
            await screen.findByText(/Updated 10:32:0\d/);

            await pass(30);
            expect(
                await screen.findByText(/Updated 10:32:3\d/),
            ).toBeInTheDocument();

            await pass(12);
            const before = searches(MAP_URL).length;
            await userEvent
                .setup({ advanceTimers: vi.advanceTimersByTime })
                .click(screen.getByRole("button", { name: "Refresh" }));
            expect(
                await screen.findByText(/Updated 10:32:4\d/),
            ).toBeInTheDocument();
            expect(searches(MAP_URL)).toHaveLength(before + 1);
        });

        it("refreshes as often as the API asks", async () => {
            await changeMap(map => ({ ...map, refreshSeconds: 10 }));
            await renderScreen(<LiveVisitMapScreen />);
            await screen.findByText("Live · 10s refresh");
            const before = searches(MAP_URL).length;
            await pass(11);
            expect(searches(MAP_URL)).toHaveLength(before + 1);
        });

        it("keeps the visits and says so when a refresh fails", async () => {
            await renderScreen(<LiveVisitMapScreen />);
            await pin(/Sarah Eze/);
            server.use(
                http.get(MAP_URL, () => apiError(500, "INTERNAL", "It broke.")),
            );
            await pass(31);

            expect(await screen.findByRole("alert")).toHaveTextContent(
                /could not refresh, so it still shows 10:32:0\d/,
            );
            expect(await pin(/Sarah Eze/)).toBeInTheDocument();
        });

        it("removes the visits once the API refuses access", async () => {
            await renderScreen(<LiveVisitMapScreen />);
            await pin(/Sarah Eze/);
            server.use(
                http.get(MAP_URL, () =>
                    apiError(403, "PERMISSION_DENIED", "Not allowed."),
                ),
            );
            await pass(31);

            expect(
                await screen.findByText("You don't have access to this."),
            ).toBeInTheDocument();
            expect(screen.queryByText("Sarah Eze")).not.toBeInTheDocument();
        });
    });
});

describe("VisitPin", () => {
    it("is one button that names the carer, patient and warning", async () => {
        await renderScreen(null);
        const { visits } = await visitsApi.liveMap();
        const sarah = visits.find(v => v.carer?.name === "Sarah Eze")!;
        const onSelect = vi.fn();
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
