import { useFormik } from "formik";
import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { comeBack } from "@/features/clinical/components/clinical.test-utils";
import {
    READ_ONLY,
    button,
    dialog,
    findButton,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { downloadBlob } from "@/lib/csv";
import { moduleApi } from "@/lib/test/moduleApi";
import { mockConsentId, mockReportId } from "@/mocks/fixtures/compliance";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { ConsentAuditScreen } from "./consent/ConsentAuditScreen";
import { NdprReportScreen } from "./ndpr/NdprReportScreen";

// covers: spec 0013 AC-2 to AC-15, on the mocked `/tenant/compliance` endpoints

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
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useSearchParams: () => new URLSearchParams(),
}));
// The calendar is tested on its own; here a date is typed as YYYY-MM-DD.
vi.mock("@/components/form/date-field", () => ({
    DateField: ({
        label,
        field,
        meta,
        helpers,
    }: {
        label: string;
        field: { value: string | null };
        meta: ReturnType<ReturnType<typeof useFormik>["getFieldMeta"]>;
        helpers: { setValue: (value: string) => void };
    }) => (
        <label>
            {label}
            <input
                value={field.value ?? ""}
                onChange={event => helpers.setValue(event.target.value)}
            />
            {meta.touched && meta.error}
        </label>
    ),
}));

const { failWith, loseAnswer, recordReads, recordSaves } =
    moduleApi("/compliance");
const compliance = () => getMockStore().compliance;
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const RETRY = /^(Try again|Retry)$/;
const rows = () => screen.getAllByRole("row").slice(1);

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("ConsentAuditScreen", () => {
    it("shows the API's figures and its first ten events (AC-2, AC-3)", async () => {
        const user = await renderPatients(<ConsentAuditScreen />);
        await settled();
        expect(figure("Total immutable events")).toHaveTextContent("11");
        expect(figure("Active grants")).toHaveTextContent("6");
        expect(rows()).toHaveLength(10);
        await user.click(button("Click to isolate revoked consent events"));
        await waitFor(() => expect(rows()).toHaveLength(3));
        expect(figure("Total immutable events")).toHaveTextContent("11");
    });

    it("combines the tab, filters and search, and exports the same (AC-4, AC-8)", async () => {
        const reads = recordReads();
        const urls: string[] = [];
        const user = await renderPatients(<ConsentAuditScreen />, {
            search: "?consent_page=2",
            onUrlUpdate: ({ queryString }) => urls.push(queryString),
        });
        await settled();
        await user.click(screen.getByRole("tab", { name: "Withdrawn" }));
        await user.click(button("Filters"));
        expect(
            await screen.findByRole("radio", { name: "All consent types" }),
        ).toBeChecked();
        expect(
            screen.getByRole("radio", { name: "All methods" }),
        ).toBeChecked();
        await user.click(
            screen.getByRole("radio", { name: "Device/Data Integration" }),
        );
        await user.click(screen.getByRole("radio", { name: "Digital" }));
        await user.click(button("Apply"));
        await user.type(screen.getByRole("searchbox"), "musa");
        // At once: the list has not caught up with the box yet.
        await user.click(button("Export CSV"));
        const same =
            "event=WITHDRAWN&code=DEVICE_DATA_INTEGRATION&method=DIGITAL&search=musa";
        await waitFor(() =>
            expect(reads).toContain(`/consents?${same}&page=0&size=10`),
        );
        expect(reads).toContain(`/consents/export?${same}`);
        await waitFor(() =>
            expect(downloadBlob).toHaveBeenCalledWith(
                "consent-audit-log.csv",
                expect.any(Blob),
            ),
        );
        expect(urls.at(-1)).toContain("consent_type=DEVICE_DATA_INTEGRATION");
        expect(urls.join()).not.toMatch(/musa|consent_page/);
    });

    it("sends nothing for a filter on All, and clears the search box too (AC-3)", async () => {
        const reads = recordReads();
        const user = await renderPatients(<ConsentAuditScreen />);
        await settled();
        expect(reads).toContain("/consents?page=0&size=10");
        await user.type(screen.getByRole("searchbox"), "nobody");
        await user.click(await findButton(/clear/i));
        expect(screen.getByRole("searchbox")).toHaveValue("");
        await waitFor(() => expect(rows()).toHaveLength(10));
    });

    it("says so when the log is empty (AC-3)", async () => {
        compliance().consents = [];
        await renderPatients(<ConsentAuditScreen />);
        expect(
            await screen.findByText("No consent audit log yet"),
        ).toBeVisible();
    });

    it("opens a record from another page, with its event and status apart (AC-5, AC-6)", async () => {
        const record = compliance().consents.find(
            ({ event }) => event.id === mockConsentId(1246),
        )!;
        record.retentionYearsAfterDischarge = 10;
        record.version = null;
        let url = "";
        const user = await renderPatients(<ConsentAuditScreen />, {
            search: `?consent_tab=granted&record=${mockConsentId(1246)}`,
            onUrlUpdate: ({ queryString }) => (url = queryString),
        });
        const sheet = await dialog("NDPR Consent Record");
        const value = (label: string) =>
            sheet.getByText(label, { selector: "dt" }).nextElementSibling;
        await sheet.findByText("Kept for 10 years after discharge");
        expect(value("Event")).toHaveTextContent("Granted");
        expect(value("Consent status now")).toHaveTextContent("Withdrawn");
        expect(value("Version")).toHaveTextContent("Not recorded");
        expect(value("Granted/Withdrawn by")).toHaveTextContent(
            "Bola Akande (Self)",
        );
        await user.click(sheet.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(url).toBe("?consent_tab=granted"));
    });

    it("says an unknown record could not be found, and keeps the log (AC-15)", async () => {
        const user = await renderPatients(<ConsentAuditScreen />, {
            search: "?record=nope",
        });
        const sheet = await dialog("NDPR Consent Record");
        await sheet.findByText("This consent record could not be found.");
        await user.keyboard("{Escape}");
        await waitFor(() => expect(rows()).toHaveLength(10));
    });

    it("keeps the rows when a refresh fails, and drops them when refused (AC-15)", async () => {
        await renderPatients(<ConsentAuditScreen />);
        await settled();
        failWith("get", "/consents", 400);
        comeBack();
        await screen.findByText(/last updated/);
        expect(rows()).toHaveLength(10);
        failWith("get", "/consents", 403, "PERMISSION_DENIED");
        comeBack();
        await waitFor(() => expect(screen.queryByRole("table")).toBeNull());
    });

    it("sends the days of the range, and names each group of choices (AC-4)", async () => {
        const reads = recordReads();
        const user = await renderPatients(<ConsentAuditScreen />, {
            search: "?consent_range=2026-10-01_2026-10-31",
        });
        await settled();
        expect(reads).toContain(
            "/consents?from=2026-10-01&to=2026-10-31&page=0&size=10",
        );
        expect(rows()).toHaveLength(2);
        await user.click(button(/^Filters/));
        for (const name of ["Consent type", "Method"])
            expect(
                await screen.findByRole("radiogroup", { name }),
            ).toBeVisible();
    });

    it("offers a reader the export, and nobody a way to change an event (AC-7, AC-14)", async () => {
        const saves = recordSaves();
        const user = await renderPatients(<ConsentAuditScreen />, {
            email: READ_ONLY,
            search: `?record=${mockConsentId(1290)}`,
        });
        const sheet = await dialog("NDPR Consent Record");
        await sheet.findByText(/^Kept for/);
        const names = screen
            .getAllByRole("button", { hidden: true })
            .map(
                control =>
                    control.getAttribute("aria-label") ?? control.textContent,
            );
        expect(names.join()).not.toMatch(/edit|delete|remove|withdraw /i);
        await user.keyboard("{Escape}");
        await user.click(await findButton("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        expect(saves).toEqual([]);
    });

    it("says an export failed, and saves no file (AC-8)", async () => {
        const user = await renderPatients(<ConsentAuditScreen />);
        await settled();
        failWith("get", "/consents/export", 500);
        await user.click(button("Export CSV"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(downloadBlob).not.toHaveBeenCalled();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("shows a failure in its own part only, until Try again works (AC-15)", async () => {
        failWith("get", "/consents/summary", 500);
        const user = await renderPatients(<ConsentAuditScreen />);
        await screen.findByText("Could not load the consent figures");
        await waitFor(() => expect(rows()).toHaveLength(10));
        server.resetHandlers();
        await user.click(button(RETRY));
        await waitFor(() =>
            expect(figure("Withdrawals logged")).toHaveTextContent("3"),
        );
    });

    it("reads every value the API leaves out as not recorded (AC-15)", async () => {
        const record = compliance().consents[0];
        Object.assign(record, {
            version: null,
            reason: null,
            processedBy: null,
            careStatus: null,
            retentionYearsAfterDischarge: 1,
        });
        Object.assign(record.event, {
            patientName: null,
            patientCode: null,
            code: null,
            category: null,
            by: null,
            relationship: null,
            method: null,
            status: "PENDING_REVIEW",
        });
        await renderPatients(<ConsentAuditScreen />, {
            search: `?record=${record.event.id}`,
        });
        const sheet = await dialog("NDPR Consent Record");
        await sheet.findByText("Kept for 1 year after discharge");
        expect(sheet.getByText("Pending review")).toBeVisible();
        expect(sheet.getAllByText("Not recorded")).toHaveLength(9);
        expect(sheet.queryByText("Not provided")).toBeNull();
    });

    it("offers Try again in the drawer, and hides a record it may not show (AC-15)", async () => {
        failWith("get", "/consents/:id", 500);
        const user = await renderPatients(<ConsentAuditScreen />, {
            search: `?record=${mockConsentId(1290)}`,
        });
        const sheet = await dialog("NDPR Consent Record");
        await sheet.findByText("We could not load this consent record");
        server.resetHandlers();
        await user.click(sheet.getByRole("button", { name: RETRY }));
        await sheet.findByText("Amina Okafor");

        failWith("get", "/consents/:id", 403, "PERMISSION_DENIED");
        comeBack();
        await sheet.findByText("You don't have access to this.");
        expect(sheet.queryByText("Amina Okafor")).toBeNull();
        expect(sheet.queryByText(/CONS-/)).toBeNull();
    });
});

/** Two years up to a past day, so no date is in the future. */
async function fill(user: UserEvent, from = "2024-02-29", to = "2026-02-28") {
    await user.click(
        await screen.findByRole("checkbox", { name: /Incident Log/ }),
    );
    await user.click(screen.getByRole("radio", { name: "PDF" }));
    await user.type(screen.getByLabelText(/From date/), from);
    await user.type(screen.getByLabelText(/To date/), to);
}
const generate = (user: UserEvent) => user.click(button("Generate Report"));

describe("NdprReportScreen", () => {
    it("generates once, downloads the file and empties the form (AC-9, AC-11)", async () => {
        const saves = recordSaves();
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        await fill(user);
        await generate(user);
        await waitFor(() =>
            expect(downloadBlob).toHaveBeenCalledWith(
                "ndpr-report-2024-02-29-to-2026-02-28.pdf",
                expect.any(Blob),
            ),
        );
        expect(saves).toEqual(["POST /reports"]);
        expect(notify.success).toHaveBeenCalledWith(
            "Report generated",
            "Check your downloads folder for the file.",
        );
        expect(screen.getByLabelText(/From date/)).toHaveValue("");
        await waitFor(() => expect(rows()).toHaveLength(3));
        expect(rows()[0]).toHaveTextContent("29 Feb 2024 to 28 Feb 2026");
    });

    it("refuses an empty form and a day over 2 years (AC-10)", async () => {
        const saves = recordSaves();
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        await generate(user);
        await screen.findByText("Select at least one report scope");
        expect(screen.getByText("Choose an export format")).toBeVisible();
        expect(screen.getByText(/Choose a start date/)).toBeVisible();
        await fill(user, "2024-02-29", "2026-03-01");
        await generate(user);
        await screen.findByText(/Choose a period of 2 years or less/);
        expect(saves).toEqual([]);
    });

    it("stays busy until the file fails, and never makes a second report (AC-11)", async () => {
        const saves = recordSaves();
        let fail = () => {};
        const slow = new Promise<void>(resolve => (fail = resolve));
        server.use(
            http.get("*/compliance/reports/:id/download", async () => {
                await slow;
                return HttpResponse.json({}, { status: 500 });
            }),
        );
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        await fill(user);
        await generate(user);
        await waitFor(() => expect(rows()).toHaveLength(3));
        expect(button("Generate Report")).toHaveAttribute("aria-busy", "true");
        await generate(user);
        fail();
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "Report generated, but the download failed",
                "Download it from the log below.",
            ),
        );
        expect(notify.error).not.toHaveBeenCalled();
        expect(saves).toEqual(["POST /reports"]);
        await waitFor(() =>
            expect(button("Generate Report")).not.toHaveAttribute("aria-busy"),
        );
    });

    it("keeps the form and reads the log again after a lost answer (AC-13)", async () => {
        const saves = recordSaves();
        const reads = recordReads();
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        loseAnswer("post", "/reports");
        await fill(user);
        const before = reads.length;
        await generate(user);
        await screen.findByText(
            "We could not confirm the report was generated.",
        );
        await waitFor(() => expect(reads.length).toBe(before + 1));
        expect(saves).toEqual(["POST /reports"]);
        expect(screen.getByLabelText(/From date/)).toHaveValue("2024-02-29");
        expect(button("Generate Report")).not.toHaveAttribute("aria-busy");

        failWith("post", "/reports", 422, "OOPS", "That period is closed.");
        await generate(user);
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "That period is closed.",
        );
        expect(screen.queryByText(/could not confirm/)).toBeNull();
    });

    it("lets a reader download but not generate (AC-12, AC-14)", async () => {
        const user = await renderPatients(<NdprReportScreen />, {
            email: READ_ONLY,
        });
        await settled();
        expect(
            screen.queryByRole("button", { name: "Generate Report" }),
        ).toBeNull();
        await user.click(button(/^Download CSV report, 1 Nov 2026/));
        await waitFor(() =>
            expect(downloadBlob).toHaveBeenCalledWith(
                "ndpr-report-2026-11-01-to-2026-12-11.csv",
                expect.any(Blob),
            ),
        );
    });

    it("reads well with words and values the app does not know (AC-15)", async () => {
        compliance().reports = [
            {
                ...compliance().reports[0],
                scopes: ["STAFF_RECORDS"],
                format: null,
                generatedByName: null,
            },
        ];
        await renderPatients(<NdprReportScreen />);
        await settled();
        const row = within(rows()[0]);
        expect(row.getByText("Staff records")).toBeVisible();
        expect(row.getAllByText("Not recorded")).toHaveLength(2);
    });

    it("says so when there are no reports (AC-9)", async () => {
        compliance().reports = [];
        await renderPatients(<NdprReportScreen />);
        expect(await screen.findByText("No report available")).toBeVisible();
    });

    /** Twelve reports: two pages. */
    const manyReports = () => {
        const [first] = compliance().reports;
        compliance().reports = Array.from({ length: 12 }, (_, n) => ({
            ...first,
            id: mockReportId(n + 1),
        }));
    };
    const openPage2 = async (user: UserEvent) => {
        await user.click(button("Next"));
        await screen.findByText("Page 2 of 2");
        await waitFor(() => expect(rows()).toHaveLength(2));
    };

    it("goes back to page 1 after a report is generated (AC-9)", async () => {
        manyReports();
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        await openPage2(user);
        await fill(user);
        await generate(user);
        await screen.findByText("Page 1 of 2");
        await waitFor(() =>
            expect(rows()[0]).toHaveTextContent("29 Feb 2024 to 28 Feb 2026"),
        );
    });

    it("goes back to page 1 after a lost answer, without claiming a report (AC-13)", async () => {
        manyReports();
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        await openPage2(user);
        failWith("post", "/reports", 504);
        await fill(user);
        await generate(user);
        await screen.findByText(
            "We could not confirm the report was generated.",
        );
        expect(await screen.findByText("Page 1 of 2")).toBeVisible();
        expect(notify.success).not.toHaveBeenCalled();
        expect(downloadBlob).not.toHaveBeenCalled();
    });

    it("keeps the form when the API fails or refuses it outright (AC-13)", async () => {
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        failWith("post", "/reports", 403, "PERMISSION_DENIED", "Not allowed.");
        await fill(user);
        await generate(user);
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledExactlyOnceWith(
                "Not allowed.",
            ),
        );
        expect(screen.getByLabelText(/From date/)).toHaveValue("2024-02-29");
        expect(screen.queryByText(/could not confirm/)).toBeNull();
        expect(downloadBlob).not.toHaveBeenCalled();
    });

    it("refuses an end before the start (AC-10)", async () => {
        const saves = recordSaves();
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        await fill(user, "2026-02-02", "2026-02-01");
        await generate(user);
        await screen.findByText(/cannot be before the start date/);
        expect(saves).toEqual([]);
    });

    describe("at 00:30 on 1 January in Nigeria, still 31 December in UTC", () => {
        beforeEach(() => {
            vi.useFakeTimers({
                toFake: ["Date"],
                now: new Date("2026-12-31T23:30:00Z"),
            });
        });
        afterEach(() => void vi.useRealTimers());

        it.each([
            ["takes", "2027-01-01", 1],
            ["refuses", "2027-01-02", 0],
        ])("%s %s as the last day (AC-10)", async (_, day, sent) => {
            const saves = recordSaves();
            const user = await renderPatients(<NdprReportScreen />);
            await settled();
            await fill(user, "2026-12-01", day);
            await generate(user);
            if (sent)
                await waitFor(() => expect(downloadBlob).toHaveBeenCalled());
            else
                await screen.findByText(/The end date cannot be in the future/);
            expect(saves).toHaveLength(sent);
        });
    });

    it("holds up only the row being downloaded, and says when it fails (AC-12)", async () => {
        let fail = () => {};
        const slow = new Promise<void>(resolve => (fail = resolve));
        server.use(
            http.get("*/compliance/reports/:id/download", async () => {
                await slow;
                return HttpResponse.json({}, { status: 500 });
            }),
        );
        const user = await renderPatients(<NdprReportScreen />);
        await settled();
        const pdf = button(/^Download PDF report/);
        await user.click(pdf);
        await waitFor(() => expect(pdf).toHaveAttribute("aria-busy", "true"));
        expect(button(/^Download CSV report/)).not.toHaveAttribute("aria-busy");
        fail();
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(pdf).not.toHaveAttribute("aria-busy");
        expect(downloadBlob).not.toHaveBeenCalled();
    });

    it("keeps the log when a refresh fails, and drops it when refused (AC-15)", async () => {
        await renderPatients(<NdprReportScreen />);
        await settled();
        failWith("get", "/reports", 500);
        comeBack();
        await screen.findByText(/last updated/);
        expect(rows()).toHaveLength(2);
        failWith("get", "/reports", 403, "PERMISSION_DENIED");
        comeBack();
        await screen.findByText("You don't have access to this.");
        expect(screen.queryByRole("table")).toBeNull();
    });
});
