import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    comeBack,
    failWith,
    recordReads,
} from "@/features/finance/components/finance.test-utils";
import { periodSoFar } from "@/features/finance/lib/days";
import {
    choose,
    findButton,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { downloadBlob } from "@/lib/csv";
import { server } from "@/mocks/node";

import { FinancialReportsScreen } from "./FinancialReportsScreen";

// covers: spec 0010 AC-3, AC-27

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

const month = { date: "2026-11-01", first: 1000, second: 400 };
const answer = (name: string, body: object) =>
    server.use(
        http.get(`*/finance/reports/${name}`, () =>
            HttpResponse.json({
                from: "2026-11-01",
                to: "2026-11-20",
                ...body,
            }),
        ),
    );
const card = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("FinancialReportsScreen", () => {
    it("asks for this month so far, then for another report, period and patient", async () => {
        const reads = recordReads();
        const user = await renderPatients(<FinancialReportsScreen />);
        const { from, to } = periodSoFar("monthly");
        await waitFor(() =>
            expect(reads).toContain(`/reports/revenue?from=${from}&to=${to}`),
        );
        await user.click(
            screen.getByRole("tab", { name: "Collection Performance" }),
        );
        await choose(user, "Reporting Period", "This quarter so far");
        const quarter = periodSoFar("quarterly");
        await waitFor(() =>
            expect(reads).toContain(
                `/reports/collections?from=${quarter.from}&to=${quarter.to}`,
            ),
        );
        await user.click(screen.getByLabelText("Filter by Patient"));
        await user.click((await screen.findAllByRole("option"))[1]);
        await waitFor(() => expect(reads.at(-1)).toMatch(/&patientId=/));
    });

    it("shows the report's own days, and a missing amount as unknown", async () => {
        answer("revenue", {
            invoiced: 1000,
            collected: null,
            outstanding: 600,
            chart: [month],
            rows: [
                {
                    patientId: "p1",
                    patientName: "Ada",
                    invoices: 3,
                    invoiced: 1000,
                    collected: null,
                    pending: 600,
                    realizationPercent: 40,
                    status: "PARTLY_PAID",
                },
            ],
        });
        await renderPatients(<FinancialReportsScreen />);
        expect(
            await screen.findByText("Figures from 1 Nov 2026 to 20 Nov 2026"),
        ).toBeVisible();
        expect(card("Total collected (NGN)")).toHaveTextContent(
            "Not available",
        );
        expect(screen.getByText("Across 3 invoices")).toBeVisible();
        expect(screen.getByText("40.0%")).toBeVisible();
        expect(screen.getByText("Partly paid")).toBeVisible();
        const table = within(screen.getByRole("table", { name: /by month/ }));
        expect(table.getByText("Nov 2026")).toBeInTheDocument();
    });

    it.each([
        [0, "₦0.00"],
        [600, "-₦600.00"],
    ])("shows deductions of %d as %s", async (deductions, text) => {
        answer("earnings", {
            gross: 1000,
            deductions,
            net: 1000 - deductions,
            chart: [],
            rows: [],
        });
        await renderPatients(<FinancialReportsScreen />, {
            search: "?report=earnings",
        });
        await waitFor(() =>
            expect(card("Total deductions (NGN)")).toHaveTextContent(text),
        );
        if (deductions === 0)
            expect(card("Total deductions (NGN)")).not.toHaveTextContent(
                /[-−]₦/,
            );
    });

    it("charts deductions as gross less net, and keeps paid out apart", async () => {
        answer("earnings", {
            gross: 1000,
            deductions: 600,
            net: 400,
            chart: [month],
            rows: [
                {
                    carerId: "c1",
                    carerName: "Bola",
                    visits: 2,
                    billableMinutes: 90,
                    gross: 1000,
                    deductions: 600,
                    net: 400,
                    paidOut: 150,
                    payoutStatus: null,
                },
            ],
        });
        await renderPatients(<FinancialReportsScreen />, {
            search: "?report=earnings",
        });
        const table = within(
            await screen.findByRole("table", { name: /by month/ }),
        );
        expect(table.getByText("₦600.00")).toBeInTheDocument();
        expect(card("Total net earnings (NGN)")).toHaveTextContent("₦400.00");
        expect(screen.getByText("₦150.00")).toBeVisible();
        expect(screen.getByText("1h 30m")).toBeVisible();
    });

    it("counts collection attempts and ranks the reasons", async () => {
        answer("collections", {
            attempts: 10,
            successful: 5,
            failed: 4,
            pending: 1,
            successfulVolume: 90000,
            successRate: 50,
            failureReasons: [
                { reason: null, count: 1 },
                { reason: "Insufficient funds", count: 3 },
            ],
            rows: [
                {
                    mandateId: "m1",
                    reference: "DDM-1",
                    patientName: "Ada",
                    attempts: 10,
                    successful: 5,
                    failed: 4,
                    lastFailureReason: null,
                    successRate: 50,
                },
            ],
        });
        await renderPatients(<FinancialReportsScreen />, {
            search: "?report=collections",
        });
        await screen.findByText("Failure Reasons Breakdown");
        expect(card("Collection success rate")).toHaveTextContent("50.0%");
        expect(screen.getByText("10.0% of attempts")).toBeVisible();
        const reasons = screen
            .getAllByRole("listitem")
            .map(item => item.textContent)
            .filter(text => /funds|No reason/.test(text ?? ""));
        expect(reasons[0]).toMatch(/Insufficient funds3 \(75%\)/);
        expect(reasons[1]).toMatch(/No reason given1 \(25%\)/);
    });

    it("exports the API's file for the same choices", async () => {
        const reads = recordReads();
        const user = await renderPatients(<FinancialReportsScreen />, {
            search: "?report=earnings&period=weekly",
        });
        await user.click(await findButton("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        const { from, to } = periodSoFar("weekly");
        expect(reads).toContain(
            `/reports/earnings/export?from=${from}&to=${to}`,
        );
    });

    it("takes the figures away once access is refused (AC-3)", async () => {
        await renderPatients(<FinancialReportsScreen />);
        await screen.findByText(/^Figures from/);
        failWith("get", "/reports/revenue", 403, "PERMISSION_DENIED");
        comeBack();
        await waitFor(() =>
            expect(screen.queryByText(/^Figures from/)).toBeNull(),
        );
        expect(document.body).not.toHaveTextContent("₦");
    });
});
