import * as React from "react";
import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUDIT_LOG_STUB } from "@/features/audit/stubs/auditLog";
import type { AuditRecord } from "@/features/audit/types";
import { downloadCsv, toCsv } from "@/lib/csv";
import { TestProviders } from "@/lib/test/TestProviders";
import { store } from "@/redux/store";

import { AuditLogScreen } from "./AuditLogScreen";
import { AuditRecordSheet } from "./AuditRecordSheet";

// covers: spec 0020 AC-2 to AC-7, Figma 4604:120011, 4604:120092, 4604:119950

vi.mock("next/navigation", () => ({
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/csv", async importOriginal => ({
    ...(await importOriginal<typeof import("@/lib/csv")>()),
    downloadCsv: vi.fn(),
}));

function renderScreen(search = "", records?: readonly AuditRecord[]) {
    render(
        <NuqsTestingAdapter searchParams={search} hasMemory>
            <TestProviders store={store}>
                <AuditLogScreen records={records} />
            </TestProviders>
        </NuqsTestingAdapter>,
    );
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
});

const rows = () =>
    within(screen.getByRole("table", { name: "Audit events" }))
        .getAllByRole("row")
        .slice(1);

async function choose(filter: string, option: string) {
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: filter }));
    await user.click(await screen.findByRole("option", { name: option }));
}

const FIRST = AUDIT_LOG_STUB[0];

describe("AuditLogScreen", () => {
    it("lists six events a page, newest first, with a link to each record", () => {
        renderScreen();

        expect(rows()).toHaveLength(6);
        expect(rows()[0]).toHaveTextContent("28 Dec 2026, 16:42");
        expect(rows()[0]).toHaveTextContent("Threshold change");
        expect(rows()[1]).toHaveTextContent("Apex Domiciliary Care (TEN-1011)");
        expect(
            screen.getByRole("link", { name: "View AUD-90412" }),
        ).toHaveAttribute("href", `/audit?record=${FIRST.event.id}`);
        expect(screen.getByText("Page 1 of 10")).toBeInTheDocument();
    });

    it("combines the filters, goes back to page 1, and clears them on Reset", async () => {
        renderScreen("?audit_page=3");

        await choose("Affected Entity", "Tenant");
        await choose("Actors", "Chinedu Eze");

        expect(screen.getByText("Page 1 of 4")).toBeInTheDocument();
        for (const row of rows()) {
            expect(row).toHaveTextContent("Chinedu Eze");
            expect(row).toHaveTextContent(/TEN-/);
        }

        await userEvent.click(screen.getByRole("button", { name: "Reset" }));
        expect(screen.getByText("Page 1 of 10")).toBeInTheDocument();
    });

    it("counts a custom range in Lagos days, both ends included", () => {
        // 23:30 UTC on the 27th is already the 28th in Lagos.
        const late = {
            ...FIRST,
            event: { ...FIRST.event, at: "2026-12-27T23:30:00Z" },
        };
        renderScreen("?audit_period=custom&audit_range=2026-12-28_2026-12-28", [
            late,
        ]);
        expect(rows()).toHaveLength(1);
    });

    it("exports the rows that match the filters", async () => {
        renderScreen("?audit_event=PLAN_UPDATED");
        await userEvent.click(
            screen.getByRole("button", { name: "Export CSV" }),
        );
        const exported = vi.mocked(downloadCsv).mock.calls[0][2];
        expect(exported).toHaveLength(10);
    });

    it("offers to clear filters that match nothing", async () => {
        renderScreen("?audit_period=custom&audit_range=2020-01-01_2020-01-02");
        await userEvent.click(
            screen.getByRole("button", { name: "Clear filters" }),
        );
        expect(rows()).toHaveLength(6);
    });

    it("shows the empty log with Reset and paging greyed out", () => {
        renderScreen("", []);

        expect(screen.getByText("No audit events yet")).toBeInTheDocument();
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
        for (const name of ["Reset", "Previous", "Next"]) {
            expect(screen.getByRole("button", { name })).toHaveAttribute(
                "aria-disabled",
                "true",
            );
        }
    });
});

describe("the audit record", () => {
    it("shows both times, who, what and each field before and after", async () => {
        renderScreen(`?record=${FIRST.event.id}`);
        const sheet = await screen.findByRole("dialog", { name: "AUD-90412" });

        for (const text of [
            "28 Dec 2026, 15:42 UTC",
            "28 Dec 2026, 16:42",
            "Amina Okafor",
            "Platform Config",
            "sess_88a41f92c0 · Chrome 131 / macOS 15.2",
            "max_api_latency_ms",
            "350",
            "300",
        ]) {
            expect(within(sheet).getByText(text)).toBeInTheDocument();
        }
        expect(within(sheet).getAllByText("Changed")).toHaveLength(2);
        // Read only: closing is the only thing to press.
        expect(within(sheet).getAllByRole("button")).toHaveLength(1);

        await userEvent.click(
            within(sheet).getByRole("button", { name: "Close" }),
        );
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("marks a field that kept its value, and one with no earlier value", async () => {
        renderScreen(`?record=${AUDIT_LOG_STUB[1].event.id}`);
        expect(await screen.findByText("Unchanged")).toBeInTheDocument();
        cleanup();
        renderScreen(`?record=${AUDIT_LOG_STUB[5].event.id}`);
        expect(await screen.findAllByText("Not recorded")).toHaveLength(2);
    });
});

/** Only the clock's date is fixed, so user events still run on real timers. */
function setToday(iso: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
}

const eventAt = (reference: string, at: string): AuditRecord => ({
    ...FIRST,
    event: { ...FIRST.event, id: reference, reference, at },
});

describe("the date range filter", () => {
    // Today is 30 Dec, so N days start on: 24 Dec (7), 1 Dec (30), 2 Oct (90).
    // Each pair sits an hour apart, either side of midnight in Lagos (23:00 UTC).
    it.each([
        ["Last 7 days", "2026-12-23T23:30:00Z", "2026-12-23T22:30:00Z"],
        ["Last 30 days", "2026-11-30T23:30:00Z", "2026-11-30T22:30:00Z"],
        ["Last 90 days", "2026-10-01T23:30:00Z", "2026-10-01T22:30:00Z"],
    ])("%s starts at midnight in Lagos", async (option, inside, outside) => {
        setToday("2026-12-30T12:00:00Z");
        renderScreen("", [
            eventAt("AUD-IN", inside),
            eventAt("AUD-OUT", outside),
        ]);
        expect(rows()).toHaveLength(2);

        await choose("Date Range", option);

        expect(rows()).toHaveLength(1);
        expect(rows()[0]).toHaveTextContent("AUD-IN");
    });

    it("starts a custom range on the last 30 days, then follows the calendar", async () => {
        setToday("2026-12-30T12:00:00Z");
        const user = userEvent.setup();
        renderScreen();

        await choose("Date Range", "Custom range");
        await user.click(
            screen.getByRole("button", {
                name: "Custom date range, 1 Dec 2026 to 30 Dec 2026. Change",
            }),
        );
        // The later day first: the two ends are swapped into order.
        await user.click(
            await screen.findByRole("button", {
                name: /28.*December|December 28/,
            }),
        );
        await user.click(
            screen.getByRole("button", { name: /27.*December|December 27/ }),
        );

        expect(
            screen.getByRole("button", {
                name: "Custom date range, 27 Dec 2026 to 28 Dec 2026. Change",
            }),
        ).toBeInTheDocument();
        expect(rows()).toHaveLength(3);

        await choose("Date Range", "All time");
        expect(
            screen.queryByRole("button", { name: /^Custom date range/ }),
        ).not.toBeInTheDocument();
        expect(screen.getByText("Page 1 of 10")).toBeInTheDocument();
    });
});

describe("the exported CSV", () => {
    async function exportCsv(records?: readonly AuditRecord[]) {
        renderScreen("", records);
        await userEvent.click(
            screen.getByRole("button", { name: "Export CSV" }),
        );
        const [filename, columns, exported] =
            vi.mocked(downloadCsv).mock.calls[0];
        return { filename, lines: toCsv(columns, exported).split("\r\n") };
    }

    it("holds every column, with both times", async () => {
        const { filename, lines } = await exportCsv();

        expect(filename).toBe("platform-audit-log.csv");
        expect(lines[0]).toBe(
            '"Reference","Timestamp (UTC)","Timestamp (WAT)","Event Type","Actor","Actor Role","Affected Entity","Entity Type","IP Address"',
        );
        expect(lines[2]).toBe(
            '"AUD-90411","28 Dec 2026, 11:18 UTC","28 Dec 2026, 12:18","Tenant suspended","Chinedu Eze","Operations admin","Apex Domiciliary Care (TEN-1011)","Tenant","197.210.70.44"',
        );
        expect(lines).toHaveLength(61);
    });

    it("leaves a cell blank when the log has no value for it", async () => {
        const { lines } = await exportCsv([
            {
                ...FIRST,
                event: {
                    ...FIRST.event,
                    entity: null,
                    entityId: null,
                    entityName: null,
                    actorId: null,
                    actorName: null,
                    actorRole: null,
                    ipAddress: null,
                },
            },
        ]);
        expect(lines[1]).toBe(
            '"AUD-90412","28 Dec 2026, 15:42 UTC","28 Dec 2026, 16:42","Threshold change","","","","",""',
        );
    });
});

describe("closing the record", () => {
    function Harness() {
        const [open, setOpen] = React.useState(false);
        return (
            <>
                <button onClick={() => setOpen(true)}>View</button>
                <AuditRecordSheet
                    record={open ? FIRST : null}
                    onClose={() => setOpen(false)}
                />
            </>
        );
    }

    it.each(["Escape", "Close"])(
        "returns focus to the control that opened it on %s",
        async how => {
            const user = userEvent.setup();
            render(<Harness />);
            const view = screen.getByRole("button", { name: "View" });
            await user.click(view);
            await screen.findByRole("dialog", { name: "AUD-90412" });

            if (how === "Escape") await user.keyboard("{Escape}");
            else
                await user.click(screen.getByRole("button", { name: "Close" }));

            await waitFor(() => expect(view).toHaveFocus());
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        },
    );
});
