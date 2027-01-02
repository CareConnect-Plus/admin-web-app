import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    REASON_TEXT,
    comeBack,
    failWith,
    finance,
    isBlocked,
    recordBodies,
    recordReads,
    recordSaves,
} from "@/features/finance/components/finance.test-utils";
import {
    READ_ONLY,
    button,
    choose,
    dialog,
    findButton,
    notFoundPage,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { downloadBlob } from "@/lib/csv";
import { mockDay } from "@/mocks/fixtures/clinical";
import { mockVisitId } from "@/mocks/fixtures/visits";
import { server } from "@/mocks/node";

import { SettlementDetailScreen } from "./SettlementDetailScreen";
import { SettlementsScreen } from "./SettlementsScreen";

// covers: spec 0010 AC-2 to AC-5, AC-7 to AC-12

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/csv", async original => ({
    ...(await original<typeof import("@/lib/csv")>()),
    downloadCsv: vi.fn(),
    downloadBlob: vi.fn(),
}));

const settlementNow = (n: number) =>
    finance().earnings.find(
        ({ earning }) => earning.visitId === mockVisitId(n),
    )!;
async function open(n: number, email?: string) {
    const user = await renderPatients(
        <SettlementDetailScreen visitId={mockVisitId(n)} />,
        { email },
    );
    await screen.findByText("Earnings breakdown");
    return user;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("SettlementsScreen", () => {
    it("lists the visits, and filters them on the server", async () => {
        const user = await renderPatients(<SettlementsScreen />);
        expect(await screen.findByText("VIS-00168")).toBeVisible();
        await user.click(screen.getByRole("tab", { name: "Disputed" }));
        await waitFor(() => expect(screen.queryByText("VIS-00168")).toBeNull());
        expect(await screen.findByText("VIS-00166")).toBeVisible();
    });

    it("takes names and amounts away once access is refused (AC-3)", async () => {
        await renderPatients(<SettlementsScreen />);
        await screen.findByText("VIS-00168");
        failWith("get", "/settlements", 403, "PERMISSION_DENIED");
        failWith("get", "/settlements/summary", 403, "PERMISSION_DENIED");
        comeBack();
        await waitFor(() => expect(screen.queryByText("VIS-00168")).toBeNull());
        await waitFor(() => expect(document.body).not.toHaveTextContent("₦"));
    });
});

describe("SettlementDetailScreen", () => {
    it("shows a reader no control (AC-4)", async () => {
        await open(168, READ_ONLY);
        expect(
            screen.queryByRole("button", { name: /Flag for Dispute/ }),
        ).toBeNull();
    });

    it("flags a pending visit with a reason", async () => {
        const user = await open(168);
        await user.click(await findButton("Flag for Dispute"));
        const box = within(await screen.findByRole("dialog"));
        await user.type(box.getByLabelText(/Reason/), REASON_TEXT);
        await user.click(
            box.getByRole("button", { name: "Flag & Pause Payout" }),
        );
        await waitFor(() =>
            expect(settlementNow(168).earning.status).toBe("DISPUTED"),
        );
        expect(await screen.findByText("Resolve dispute")).toBeVisible();
    });

    it("sends nothing and keeps the note when the read before fails (AC-5)", async () => {
        const user = await open(168);
        await user.click(await findButton("Flag for Dispute"));
        const box = within(await screen.findByRole("dialog"));
        await user.type(box.getByLabelText(/Reason/), REASON_TEXT);
        failWith("get", "/settlements/:id", 500);
        const saves = recordSaves();
        await user.click(
            box.getByRole("button", { name: "Flag & Pause Payout" }),
        );
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(saves).toEqual([]);
        expect(box.getByLabelText(/Reason/)).toHaveValue(REASON_TEXT);
    });

    it("has no flag button on a failed visit or one in a payout (AC-9, AC-12)", async () => {
        await open(165);
        expect(
            screen.getByText("This visit does not qualify for pay"),
        ).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /Flag|Retry|Recalculate/ }),
        ).toBeNull();
    });

    it("links a visit to its payout, and does not offer to flag it", async () => {
        await open(164);
        expect(
            screen.getByRole("link", { name: "PAY-2026-00127" }),
        ).toBeVisible();
        expect(screen.queryByRole("button", { name: /Flag/ })).toBeNull();
    });

    it("needs a decision and a note, and asks again before a reject (AC-10)", async () => {
        const user = await open(166);
        const saves = recordSaves();
        await user.click(await findButton("Resolve Dispute"));
        await user.click(screen.getByRole("radio", { name: "Reject payment" }));
        await user.click(button("Resolve Dispute"));
        expect(saves).toEqual([]);
        await user.type(screen.getByLabelText(/Resolution note/), REASON_TEXT);
        await user.click(button("Resolve Dispute"));
        const box = await dialog("Reject this payment?");
        expect(saves).toEqual([]);
        await user.click(box.getByRole("button", { name: "Reject Payment" }));
        await waitFor(() => expect(saves).toHaveLength(1));
        await waitFor(() =>
            expect(settlementNow(166).earning.status).toBe("FAILED"),
        );
    });

    it("recalculates only with the band that was previewed (AC-11)", async () => {
        const user = await open(167);
        const recalculate = await findButton("Recalculate");
        isBlocked(recalculate);
        await screen.findByText("Select pay band");
        await choose(user, "Pay Band*", "Senior Carer Band");
        await user.type(screen.getByLabelText(/^Note/), REASON_TEXT);
        await user.click(button("Preview calculation"));
        await waitFor(() =>
            expect(document.body).toHaveTextContent("₦2,500.00"),
        );
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(button("Recalculate")).not.toHaveAttribute(
                "aria-disabled",
                "true",
            ),
        );
        await choose(user, "Pay Band*", "Nursing Band");
        isBlocked(button("Recalculate"));
        await choose(user, "Pay Band*", "Senior Carer Band");
        await waitFor(() =>
            expect(button("Recalculate")).not.toHaveAttribute(
                "aria-disabled",
                "true",
            ),
        );
        await user.click(button("Recalculate"));
        await waitFor(() =>
            expect(settlementNow(167).earning.payBandName).toBe(
                "Senior Carer Band",
            ),
        );
    });
});

describe("the settlements list and its address (AC-2)", () => {
    it("keeps the page in the URL, and asks the API for that page", async () => {
        const [first] = finance().earnings;
        for (let n = 1; n <= 10; n += 1)
            finance().earnings.push({
                ...first,
                earning: {
                    ...first.earning,
                    visitId: mockVisitId(500 + n),
                    visitRef: `VIS-00${500 + n}`,
                },
            });
        const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
        const reads = recordReads();
        const user = await renderPatients(<SettlementsScreen />, {
            onUrlUpdate,
        });
        await screen.findByText("VIS-00168");
        await user.click(button("Next"));
        expect(await screen.findByText("VIS-00510")).toBeVisible();
        expect(onUrlUpdate.mock.lastCall![0].queryString).toContain(
            "settlements_page=2",
        );
        expect(reads.some(line => line.includes("page=1&size=10"))).toBe(true);
    });

    it("never puts the search text in the URL", async () => {
        const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
        const user = await renderPatients(<SettlementsScreen />, {
            onUrlUpdate,
        });
        await screen.findByText("VIS-00168");
        const reads = recordReads();
        await user.type(screen.getByRole("searchbox"), "VIS-00166");
        await waitFor(() => expect(screen.queryByText("VIS-00168")).toBeNull());
        expect(reads.some(line => line.includes("search=VIS-00166"))).toBe(
            true,
        );
        await user.click(screen.getByRole("tab", { name: "Disputed" }));
        await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
        for (const [{ queryString }] of onUrlUpdate.mock.calls)
            expect(queryString).not.toContain("166");
    });

    it("reads the dates from the URL for the rows and the figures", async () => {
        const reads = recordReads();
        const [from, to] = [mockDay(-4), mockDay(-3)];
        await renderPatients(<SettlementsScreen />, {
            search: `?settlements_range=${from}_${to}`,
        });
        expect(await screen.findByText("VIS-00167")).toBeVisible();
        expect(screen.queryByText("VIS-00168")).toBeNull();
        expect(screen.queryByText("This month so far")).toBeNull();
        for (const path of ["/settlements?", "/settlements/summary?"]) {
            const line = reads.find(read => read.startsWith(path));
            expect(line).toContain(`from=${from}`);
            expect(line).toContain(`to=${to}`);
        }
    });
});

describe("the states of the settlements list (AC-3)", () => {
    it("says nothing matches, and shows the rows again once the search is empty", async () => {
        const user = await renderPatients(<SettlementsScreen />);
        await screen.findByText("VIS-00168");
        await user.type(screen.getByRole("searchbox"), "zzz");
        expect(
            await screen.findByText("No results match these filters"),
        ).toBeVisible();
        await user.clear(screen.getByRole("searchbox"));
        expect(await screen.findByText("VIS-00168")).toBeVisible();
    });

    it("keeps the rows when a refresh fails, and says so", async () => {
        await renderPatients(<SettlementsScreen />);
        await screen.findByText("VIS-00168");
        failWith("get", "/settlements", 500);
        comeBack();
        expect(
            await screen.findByText("This page could not refresh"),
        ).toBeVisible();
        expect(screen.getByText("VIS-00168")).toBeVisible();
    });

    it("is not found for an unknown visit", async () => {
        await renderPatients(
            <SettlementDetailScreen visitId={mockVisitId(999)} />,
        );
        expect(await notFoundPage()).toBeVisible();
    });
});

describe("exporting settlements (AC-7)", () => {
    it("asks for every row with the same filters, not only this page", async () => {
        const [from, to] = [mockDay(-20), mockDay(0)];
        const user = await renderPatients(<SettlementsScreen />, {
            search: `?settlements_tab=disputed&settlements_range=${from}_${to}`,
        });
        await screen.findByText("VIS-00166");
        const reads = recordReads();
        await user.click(await findButton("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        const line = reads.find(read => read.includes("/export"))!;
        const query = new URLSearchParams(line.split("?")[1]);
        expect(Object.fromEntries(query)).toEqual({
            status: "DISPUTED",
            from,
            to,
        });
        expect(notify.success).toHaveBeenCalled();
    });

    it("warns when there are more rows than one file holds", async () => {
        const rows = finance().earnings.map(({ earning }) => earning);
        server.use(
            http.get("*/finance/settlements", () =>
                HttpResponse.json({
                    items: rows,
                    page: 0,
                    size: 10,
                    totalItems: 10_001,
                    totalPages: 1_001,
                }),
            ),
        );
        const user = await renderPatients(<SettlementsScreen />);
        await screen.findByText("VIS-00168");
        await user.click(await findButton("Export CSV"));
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "Only the first 10,000 visits were exported",
                expect.any(String),
            ),
        );
        expect(notify.success).not.toHaveBeenCalled();
    });
});

describe("one settlement", () => {
    it("shows its payout, and none of the wallet fields (AC-8)", async () => {
        await open(163);
        expect(
            screen.getByRole("link", { name: "PAY-2026-00128" }),
        ).toBeVisible();
        expect(screen.getByText("Processed")).toBeVisible();
        expect(screen.queryByText("Not settled")).toBeNull();
        expect(document.body).not.toHaveTextContent(/wallet|transaction/i);
    });

    it("says when it is in no payout yet (AC-8)", async () => {
        await open(168);
        expect(screen.getByText("Not in a payout yet")).toBeVisible();
        expect(screen.getByText("Not settled")).toBeVisible();
    });

    it("chooses nothing in advance, and releases without asking twice (AC-10)", async () => {
        const user = await open(166);
        await user.click(await findButton("Resolve Dispute"));
        for (const choice of screen.getAllByRole("radio"))
            expect(choice).not.toBeChecked();
        const bodies = recordBodies<object>("/resolve");
        await user.click(
            screen.getByRole("radio", { name: "Release payment" }),
        );
        await user.type(screen.getByLabelText(/Resolution note/), REASON_TEXT);
        await user.click(button("Resolve Dispute"));
        await waitFor(() =>
            expect(settlementNow(166).earning.status).toBe("PENDING"),
        );
        expect(bodies).toEqual([{ decision: "RELEASE", note: REASON_TEXT }]);
    });
});
