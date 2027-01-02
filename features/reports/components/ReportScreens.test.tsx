import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    renderPatients,
    READ_ONLY,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { OperationalScreen } from "@/features/reports/components/operational/OperationalScreen";
import { SatisfactionScreen } from "@/features/reports/components/satisfaction/SatisfactionScreen";
import { daysAgo, lastDays } from "@/features/reports/lib/period";
import { downloadBlob } from "@/lib/csv";
import { moduleApi } from "@/lib/test/moduleApi";
import { server } from "@/mocks/node";

// covers: spec 0014, on the mocked `/tenant/reports` endpoints

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/csv", async original => ({
    ...(await original<typeof import("@/lib/csv")>()),
    downloadBlob: vi.fn(),
}));

const { failWith, recordReads } = moduleApi("/reports");
const answer = (path: string, body: object) =>
    server.use(
        http.get(`*/api/v1/admin/tenant/reports${path}`, () =>
            HttpResponse.json(body),
        ),
    );
const pageOf = (items: object[]) => ({
    items,
    page: 0,
    size: 5,
    totalItems: items.length,
    totalPages: 1,
});
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).parentElement!;
const table = (name: string) => screen.getByRole("table", { name });
const rowsOf = (name: string) =>
    within(table(name)).getAllByRole("row").slice(1);
const month = `from=${daysAgo(29)}&to=${daysAgo(0)}`;

/** Coming back to the tab, which reads everything on screen again. */
const comeBack = () =>
    act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
    });

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
    server.events.removeAllListeners();
    focusManager.setFocused(undefined);
});

describe("SatisfactionScreen", () => {
    it("asks for the last 30 days and shows the API's figures", async () => {
        const reads = recordReads();
        answer("/satisfaction", {
            summary: {
                from: daysAgo(29),
                to: daysAgo(0),
                averageRating: 4.14,
                previousAverage: 4.34,
                ratedVisits: 1200,
                unratedVisits: 7,
                lowRatedVisits: 3,
            },
            trend: [
                { date: daysAgo(1), averageRating: 4.14, ratedVisits: 1200 },
            ],
        });
        await renderPatients(<SatisfactionScreen />);
        await settled();

        expect(figure("Organization average rating")).toHaveTextContent(
            /4\.1 out of 5 stars−0\.2 ?vs\. prior period/,
        );
        expect(figure("Rated visits covered")).toHaveTextContent(
            "1,2007 unrated/skipped excluded from averages",
        );
        expect(figure("Low-rated visits")).toHaveTextContent(
            "3Rated 1 or 2 stars",
        );
        // Every day of the range, though the API sent one.
        expect(rowsOf("Average satisfaction rating, by day")).toHaveLength(30);
        expect(reads).toContain(`/satisfaction?${month}`);
        expect(reads).toContain(`/satisfaction/carers?${month}&page=0&size=5`);
    });

    it("pages the carers on the server, and goes back to page 1 on a new view", async () => {
        const reads = recordReads();
        const user = await renderPatients(<SatisfactionScreen />, {
            search: "?range=quarter",
        });
        await settled();
        expect(rowsOf("Carer Rating Overview")).toHaveLength(5);
        const esther = within(table("Carer Rating Overview"))
            .getByText("Esther Taiwo")
            .closest("tr")!;
        expect(esther).toHaveTextContent("No ratings yet");

        await user.click(button("Next"));
        await waitFor(() =>
            expect(rowsOf("Carer Rating Overview")).toHaveLength(2),
        );
        await user.click(button("Low rated"));
        await settled();
        expect(reads.at(-1)).toMatch(/carers\?.*lowOnly=true&page=0&size=5$/);
        expect(button("Low rated")).toHaveFocus();

        // Back to the first view: page 1, not the page it was left on.
        await user.click(button("All ratings"));
        await waitFor(() =>
            expect(rowsOf("Carer Rating Overview")).toHaveLength(5),
        );
        expect(reads.at(-1)).toMatch(/carers\?.*page=0&size=5$/);
    });

    it("goes back to page 1 on Custom, though its days are the same", async () => {
        const user = await renderPatients(<SatisfactionScreen />);
        await settled();
        await user.click(button("Next"));
        await waitFor(() =>
            expect(rowsOf("Carer Rating Overview")).toHaveLength(2),
        );
        await user.click(button("Custom"));
        await waitFor(() =>
            expect(rowsOf("Carer Rating Overview")).toHaveLength(5),
        );
    });

    it("has clear periods and no Filter by", async () => {
        await renderPatients(<SatisfactionScreen />);
        await settled();
        for (const name of ["Last 7 days", "Last 30 days", "Last 90 days"])
            expect(button(name)).toBeInTheDocument();
        expect(screen.queryByText("Filter by")).not.toBeInTheDocument();
    });

    it("refuses a custom range over 365 days and keeps the dates", async () => {
        const onUrlUpdate = vi.fn();
        const [from, to] = [daysAgo(364), daysAgo(0)];
        const user = await renderPatients(<SatisfactionScreen />, {
            search: `?range=custom&from=${from}&to=${to}`,
            onUrlUpdate,
        });
        await settled();
        const picker = button(/^Custom date range/);
        const before = picker.textContent;
        await user.click(picker);
        // From a day in the month before the first one on screen, to today.
        const open = within(await screen.findByRole("dialog"));
        await user.click(open.getByRole("button", { name: /previous month/i }));
        await user.click(open.getAllByText("10")[0]);
        for (let month = 0; month < 13; month++)
            await user.click(open.getByRole("button", { name: /next month/i }));
        // The last one that can be picked: an earlier month can show here too.
        await user.click(
            open
                .getAllByText(String(Number(to.slice(8))), {
                    selector: "button:not([disabled])",
                })
                .at(-1)!,
        );
        expect(notify.error).toHaveBeenCalledWith("Choose 365 days or fewer.");
        expect(button(/^Custom date range/)).toHaveTextContent(before!);
        expect(onUrlUpdate).not.toHaveBeenCalled();
    });

    it("shows 14 days, with no message, for a link that is too long", async () => {
        const reads = recordReads();
        await renderPatients(<SatisfactionScreen />, {
            search: `?range=custom&from=${daysAgo(365)}&to=${daysAgo(0)}`,
        });
        await settled();
        const { from, to } = lastDays(14);
        expect(reads).toContain(`/satisfaction?from=${from}&to=${to}`);
        expect(notify.error).not.toHaveBeenCalled();
    });

    it("hides the carers when access is removed, and keeps the figures", async () => {
        const user = await renderPatients(<SatisfactionScreen />);
        await settled();
        await user.click(button("Last 7 days"));
        await settled();
        failWith("get", "/satisfaction/carers", 403, "PERMISSION_DENIED");
        await comeBack();
        await waitFor(() =>
            expect(screen.queryByText("Sarah Eze")).not.toBeInTheDocument(),
        );
        expect(figure("Low-rated visits")).toBeInTheDocument();
        expect(
            screen.queryByText("This page could not refresh"),
        ).not.toBeInTheDocument();
    });

    it("lists a carer's low rated visits, each opening its visit", async () => {
        const reads = recordReads();
        const user = await renderPatients(<SatisfactionScreen />, {
            search: "?range=quarter&view=low",
        });
        await settled();
        await user.click(
            screen.getAllByRole("button", { name: /^View visits/ })[0],
        );
        const open = await dialog("Low rated visits");
        const items = await open.findAllByRole("listitem");
        expect(items[0]).toHaveTextContent(/[12] out of 5 stars/);
        expect(within(items[0]).getByRole("link")).toHaveAttribute(
            "href",
            expect.stringMatching(/^\/visits\/[0-9a-f-]{36}$/),
        );
        expect(reads.at(-1)).toMatch(
            /^\/satisfaction\/visits\?.*carerId=.*lowOnly=true/,
        );
    });

    it("shows a low rated visit the API says little about", async () => {
        answer(
            "/satisfaction/visits",
            pageOf([
                {
                    visitId: null,
                    visitRef: "VIS-77",
                    scheduledStart: "2026-12-10T22:30:00Z",
                    patientName: "Ada Obi",
                    rating: 1,
                    feedback: "Came late",
                    ratedAt: "2026-12-20T09:00:00Z",
                },
                { visitId: null, scheduledStart: null, rating: 2 },
            ]),
        );
        const user = await renderPatients(<SatisfactionScreen />, {
            search: "?range=quarter&view=low",
        });
        await settled();
        await user.click(
            screen.getAllByRole("button", { name: /^View visits/ })[0],
        );
        const open = await dialog("Low rated visits");
        const [known, bare] = await open.findAllByRole("listitem");
        // The day of the visit, in Lagos, and not the day it was rated.
        expect(known).toHaveTextContent(
            /VIS-77.*Ada Obi • 10 Dec 2026, 23:30.*Came late/,
        );
        expect(bare).toHaveTextContent(
            /Patient not recorded • Date not recorded.*No feedback left/,
        );
        expect(open.queryByRole("link")).not.toBeInTheDocument();
    });

    it("gives the focus back to View visits when the list closes", async () => {
        const user = await renderPatients(<SatisfactionScreen />, {
            search: "?range=quarter&view=low",
        });
        await settled();
        const [opener] = screen.getAllByRole("button", {
            name: /^View visits ?rated low for \w+/,
        });
        await user.click(opener);
        await dialog("Low rated visits");
        await user.keyboard("{Escape}");
        await waitFor(() => expect(opener).toHaveFocus());
    });

    it("refuses only the visits when their access is refused", async () => {
        failWith("get", "/satisfaction/visits", 403, "PERMISSION_DENIED");
        const user = await renderPatients(<SatisfactionScreen />, {
            search: "?range=quarter&view=low",
        });
        await settled();
        await user.click(
            screen.getAllByRole("button", { name: /^View visits/ })[0],
        );
        const open = await dialog("Low rated visits");
        expect(
            await open.findByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(open.queryByRole("listitem")).not.toBeInTheDocument();
    });

    it("shows dashes, and no 0, when there is nothing to compare", async () => {
        answer("/satisfaction", { summary: null, trend: [] });
        await renderPatients(<SatisfactionScreen />);
        await settled();
        expect(figure("Organization average rating")).toHaveTextContent(
            /–No ratings yet–No prior ratings to compare ?vs\. prior period/,
        );
        expect(figure("Rated visits covered")).toHaveTextContent(
            "–Not available",
        );
        expect(figure("Low-rated visits")).toHaveTextContent("–Not available");
    });

    it("keeps the range and the view in the URL", async () => {
        const onUrlUpdate = vi.fn();
        const user = await renderPatients(<SatisfactionScreen />, {
            onUrlUpdate,
        });
        await settled();
        await user.click(button("Last 90 days"));
        await user.click(button("Low rated"));
        await waitFor(() =>
            expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe(
                "?range=quarter&view=low",
            ),
        );
    });

    it("hides View visits from an admin who cannot open Visits", async () => {
        await renderPatients(<SatisfactionScreen />, {
            search: "?range=quarter&view=low",
            email: "finance@careconnect.test",
        });
        await settled();
        expect(rowsOf("Carer Rating Overview").length).toBeGreaterThan(0);
        expect(
            screen.queryByRole("button", { name: /^View visits/ }),
        ).not.toBeInTheDocument();
    });

    it("shows both empty states for a range with no ratings", async () => {
        await renderPatients(<SatisfactionScreen />, {
            search: `?range=custom&from=${daysAgo(400)}&to=${daysAgo(390)}`,
        });
        await settled();
        expect(screen.getByText("No data available")).toBeInTheDocument();
        expect(screen.getByText("No report available")).toBeInTheDocument();
    });

    it("keeps the carers when only the figures fail", async () => {
        failWith("get", "/satisfaction", 500);
        await renderPatients(<SatisfactionScreen />);
        expect(
            await screen.findByText(
                "We could not load the satisfaction figures",
            ),
        ).toBeInTheDocument();
        expect(table("Carer Rating Overview")).toBeInTheDocument();
    });
});

describe("OperationalScreen", () => {
    it.each([
        ["visits", "Visit Summary", "Total scheduled visits"],
        ["carers", "Carer Activity Summary", "Active carers deployed"],
        ["outcomes", "Patient Outcomes Summary", "Patients monitored"],
        ["missed-visits", "Missed Visits Log", "Total missed visits"],
        ["incidents", "Incident Summary", "Total logged incidents"],
    ])("reads the %s report for the month", async (name, title, first) => {
        const reads = recordReads();
        await renderPatients(<OperationalScreen />, {
            search: `?report=${name}`,
        });
        await settled();
        expect(rowsOf(title).length).toBeGreaterThan(0);
        expect(figure(first)).toHaveTextContent(/\d/);
        expect(reads.sort()).toEqual([
            `/care/${name}/summary?${month}`,
            `/care/${name}?${month}&page=0&size=5`,
        ]);
        expect(
            screen.queryByText(/Some details are missing/),
        ).not.toBeInTheDocument();
    });

    it("says which details the server did not send, and shows no false 0", async () => {
        answer("/care/visits/summary", { scheduled: 9 });
        answer("/care/visits", {
            items: [{ visitRef: "VIS-9", status: "PAUSED_BY_CARER" }],
            page: 0,
            size: 5,
            totalItems: 1,
            totalPages: 1,
        });
        await renderPatients(<OperationalScreen />);
        await settled();
        expect(
            screen.getByText(/^The server did not send: Completed visits/),
        ).toBeInTheDocument();
        expect(figure("Total scheduled visits")).toHaveTextContent("9");
        expect(figure("Missed visits")).toHaveTextContent(
            "–Not availableOf scheduled visits",
        );
        // A status this app does not know still reads well.
        expect(screen.getByText("Paused by carer")).toBeInTheDocument();
    });

    it("names a missing detail for a read only admin too", async () => {
        answer("/care/incidents/summary", { total: 2, open: 1, closed: 1 });
        await renderPatients(<OperationalScreen />, {
            search: "?report=incidents",
            email: READ_ONLY,
        });
        await settled();
        expect(
            screen.getByText(
                "The server did not send: High / Critical severity.",
            ),
        ).toBeInTheDocument();
    });

    it("shows a dash for a null or broken value, without a notice", async () => {
        answer(
            "/care/visits",
            pageOf([
                {
                    visitRef: "VIS-9",
                    patientName: "Ada Obi",
                    patientCode: null,
                    carerName: null,
                    scheduledStart: "not a date",
                    scheduledEnd: null,
                    actualMinutes: null,
                    tasksCompleted: 0,
                    tasksTotal: null,
                    status: null,
                },
            ]),
        );
        await renderPatients(<OperationalScreen />);
        await settled();
        const cells = within(rowsOf("Visit Summary")[0])
            .getAllByRole("cell")
            .map(cell => cell.textContent);
        const dash = "–Not available";
        expect(cells).toEqual([
            "Ada Obi",
            `VIS-9${dash}`,
            dash,
            `${dash}–${dash}`,
            dash,
            `0 of ${dash}`,
            dash,
        ]);
        expect(
            screen.queryByText(/Some details are missing/),
        ).not.toBeInTheDocument();
    });

    it("works out the share of missed visits", async () => {
        answer("/care/visits/summary", {
            scheduled: 8,
            completed: 7,
            onTimePercent: 94.2,
            missed: 1,
        });
        await renderPatients(<OperationalScreen />);
        await settled();
        expect(figure("Missed visits")).toHaveTextContent(
            "112.5% of scheduled visits",
        );
        expect(figure("On-time arrival rate")).toHaveTextContent("94.2%");
    });

    it("never shows one period's rows under another", async () => {
        const user = await renderPatients(<OperationalScreen />);
        await settled();
        expect(screen.getByText("VIS-00124")).toBeInTheDocument();
        server.use(
            http.get("*/tenant/reports/care/visits", async () => {
                await delay("infinite");
            }),
        );
        await choose(user, "Date Range", "Last 7 days");
        await waitFor(() =>
            expect(screen.queryByText("VIS-00124")).not.toBeInTheDocument(),
        );
        expect(button("Export CSV")).toBeDisabled();
    });

    it("keeps the report and period in the URL", async () => {
        const onUrlUpdate = vi.fn();
        const user = await renderPatients(<OperationalScreen />, {
            onUrlUpdate,
        });
        await settled();
        await user.click(button("Incident summary"));
        await choose(user, "Date Range", "Last 90 days");
        await waitFor(() =>
            expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe(
                "?report=incidents&period=quarterly",
            ),
        );
    });

    it("goes to the last page when the report got shorter", async () => {
        const user = await renderPatients(<OperationalScreen />);
        await settled();
        answer("/care/visits", { ...pageOf([]), totalItems: 0, page: 1 });
        await user.click(button("Next"));
        expect(
            await screen.findByText("No report available"),
        ).toBeInTheDocument();
    });

    it("tries a failed part again on its own", async () => {
        failWith("get", "/care/visits", 500);
        const user = await renderPatients(<OperationalScreen />);
        await screen.findByText("We could not load this report");
        expect(figure("Total scheduled visits")).toBeInTheDocument();
        server.resetHandlers();
        await user.click(
            screen.getByRole("button", { name: /retry|try again/i }),
        );
        expect(await screen.findByText("VIS-00124")).toBeInTheDocument();
    });

    it("names the file after the period it asked for, also if you move on", async () => {
        const user = await renderPatients(<OperationalScreen />);
        await settled();
        let finish = () => {};
        const wait = new Promise<void>(resolve => (finish = resolve));
        server.use(
            http.get("*/tenant/reports/care/visits/export", async () => {
                await wait;
                return new HttpResponse("a,b");
            }),
        );
        await user.click(button("Export CSV"));
        expect(
            screen.getByRole("button", { name: /Export CSV/ }),
        ).toHaveAttribute("aria-busy", "true");
        await user.click(button("Carer activity"));
        await choose(user, "Date Range", "Last 7 days");
        finish();
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        expect(vi.mocked(downloadBlob).mock.calls[0][0]).toBe(
            `visit-summary-${daysAgo(29)}-to-${daysAgo(0)}.csv`,
        );
    });

    it("shows the empty state for a week with no missed visits", async () => {
        await renderPatients(<OperationalScreen />, {
            search: "?report=missed-visits&period=weekly",
        });
        await settled();
        expect(screen.getByText("No report available")).toBeInTheDocument();
        expect(figure("Total missed visits")).toHaveTextContent("0");
    });

    it("downloads the server's file for the report and period", async () => {
        const reads = recordReads();
        const user = await renderPatients(<OperationalScreen />, {
            search: "?report=incidents",
        });
        await settled();
        await user.click(button("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        const [name, file] = vi.mocked(downloadBlob).mock.calls[0];
        expect(name).toBe(
            `incident-summary-${daysAgo(29)}-to-${daysAgo(0)}.csv`,
        );
        expect(file.size).toBeGreaterThan(0);
        expect(reads.at(-1)).toBe(`/care/incidents/export?${month}`);
        expect(notify.success).toHaveBeenCalledOnce();
    });

    it("waits for the rows before it can export", async () => {
        failWith("get", "/care/visits", 500);
        await renderPatients(<OperationalScreen />);
        expect(button("Export CSV")).toBeDisabled();
        await settled();
        expect(button("Export CSV")).toBeDisabled();
    });

    it("says when the file could not be made", async () => {
        failWith("get", "/care/visits/export", 500);
        const user = await renderPatients(<OperationalScreen />);
        await settled();
        await user.click(button("Export CSV"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(downloadBlob).not.toHaveBeenCalled();
    });

    it("keeps old rows with a warning when a refresh fails", async () => {
        await renderPatients(<OperationalScreen />);
        await settled();
        failWith("get", "/care/visits", 500);
        await comeBack();
        expect(
            await screen.findByText("This page could not refresh", undefined, {
                timeout: 5000,
            }),
        ).toBeInTheDocument();
        expect(screen.getByText(/last updated/)).toBeInTheDocument();
        expect(rowsOf("Visit Summary")).toHaveLength(5);
    });

    it("drops every patient detail when access is removed while open", async () => {
        const user = await renderPatients(<OperationalScreen />);
        await settled();
        expect(screen.getByText("Amina Okafor")).toBeInTheDocument();
        failWith("get", "/care/visits", 403, "PERMISSION_DENIED");
        failWith("get", "/care/visits/summary", 403, "PERMISSION_DENIED");
        failWith("get", "/care/carers", 403, "PERMISSION_DENIED");
        failWith("get", "/care/carers/summary", 403, "PERMISSION_DENIED");
        // The refusal comes on page 2, while page 1 is still kept.
        await user.click(button("Next"));
        await waitFor(() =>
            expect(screen.queryByText("Amina Okafor")).not.toBeInTheDocument(),
        );
        expect(button("Export CSV")).toBeDisabled();

        // Changing the report and back must not show the kept rows again.
        const seen: boolean[] = [];
        const watch = new MutationObserver(() =>
            seen.push(screen.queryByText("Amina Okafor") !== null),
        );
        await user.click(button("Carer activity"));
        await settled();
        watch.observe(document.body, { childList: true, subtree: true });
        await user.click(button("Visit summary"));
        await settled();
        watch.disconnect();
        expect(seen.length).toBeGreaterThan(0);
        expect(seen).not.toContain(true);
    });

    it("does not export an empty report", async () => {
        const user = await renderPatients(<OperationalScreen />, {
            search: "?report=missed-visits&period=weekly",
        });
        await settled();
        await user.click(button("Export CSV"));
        expect(notify.info).toHaveBeenCalledOnce();
        expect(downloadBlob).not.toHaveBeenCalled();
    });

    it("says access is denied without a retry", async () => {
        failWith("get", "/care/visits", 403, "PERMISSION_DENIED");
        failWith("get", "/care/visits/summary", 403, "PERMISSION_DENIED");
        await renderPatients(<OperationalScreen />);
        await settled();
        expect(
            screen.queryByRole("button", { name: /retry|try again/i }),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });
});
