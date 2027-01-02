import * as React from "react";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    REASON_TEXT,
    finance,
    isBlocked,
    lastCsv,
    loseAnswer,
    recordBodies,
    recordSaves,
} from "@/features/finance/components/finance.test-utils";
import { SettlementDetailScreen } from "@/features/finance/components/settlements/SettlementDetailScreen";
import { dayFromToday } from "@/features/finance/lib/days";
import {
    READ_ONLY,
    button,
    dialog,
    findButton,
    notFoundPage,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { mockPayoutId } from "@/mocks/fixtures/finance";
import { mockVisitId } from "@/mocks/fixtures/visits";
import { server } from "@/mocks/node";

import { PayoutDetailScreen } from "./PayoutDetailScreen";
import { PayoutsScreen } from "./PayoutsScreen";

// covers: spec 0010 AC-3 to AC-6, AC-13 to AC-16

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

const TICK = "I checked the list and want to run it again";

/** The payouts page, with a button that leaves it and comes back. */
function Visit() {
    const [here, setHere] = React.useState(true);
    return (
        <>
            <button onClick={() => setHere(now => !now)}>
                Leave or return
            </button>
            {here && <PayoutsScreen />}
        </>
    );
}
async function startRun() {
    const user = await renderPatients(<Visit />);
    await user.click(await findButton("Run Payouts"));
    const box = await dialog("Run payouts");
    await user.click(box.getByRole("button", { name: "Run Payouts" }));
    return user;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("running payouts", () => {
    it("shows who is paid and who is skipped, then settles the visits (AC-14, AC-15)", async () => {
        const user = await startRun();
        const result = await dialog("2 payouts created");
        expect(result.getByText("1 carer skipped")).toBeVisible();
        const made = finance().payouts.find(({ visitIds }) =>
            visitIds.includes(mockVisitId(168)),
        )!;
        await user.click(result.getByRole("button", { name: "Done" }));
        document.body.innerHTML = "";

        await renderPatients(<PayoutDetailScreen id={made.payout.id} />);
        await user.click(await findButton("Record Result"));
        const box = await dialog("Record payout result");
        await user.click(box.getByRole("radio", { name: "Processed" }));
        await user.click(box.getByRole("button", { name: "Record Result" }));
        await waitFor(() => expect(made.payout.status).toBe("PROCESSED"));
        document.body.innerHTML = "";

        await renderPatients(
            <SettlementDetailScreen visitId={mockVisitId(168)} />,
        );
        expect(
            await screen.findByText("Settled", {
                selector: "[data-slot=badge]",
            }),
        ).toBeVisible();
    });

    it("sends one request when its answer is lost, and stays blocked until the tick (AC-6, AC-16)", async () => {
        loseAnswer("post", "/payouts/run");
        const saves = recordSaves();
        const user = await startRun();
        await screen.findByText("The last payout run may have gone through");
        expect(saves).toEqual(["POST /payouts/run"]);
        isBlocked(button("Run Payouts"));
        await user.click(button("Leave or return"));
        expect(screen.queryByText("Payout Management")).toBeNull();
        await user.click(button("Leave or return"));
        isBlocked(await findButton("Run Payouts"));
        await user.click(screen.getByRole("checkbox", { name: TICK }));
        expect(button("Run Payouts")).not.toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });

    it("is blocked without a tick while it is still being sent (AC-16)", async () => {
        let answer = () => {};
        server.use(
            http.post("*/finance/payouts/run", async () => {
                await new Promise<void>(resolve => {
                    answer = resolve;
                });
                return HttpResponse.json(
                    { error: "OOPS", message: "Server words" },
                    { status: 500 },
                );
            }),
        );
        const user = await startRun();
        await user.click(
            screen.getByRole("button", {
                name: "Leave or return",
                hidden: true,
            }),
        );
        await user.click(
            await screen.findByRole("button", {
                name: "Leave or return",
                hidden: true,
            }),
        );
        isBlocked(await findButton("Run Payouts"));
        expect(screen.queryByRole("checkbox", { name: TICK })).toBeNull();
        answer();
        expect(
            await screen.findByRole("checkbox", { name: TICK }),
        ).toBeVisible();
        isBlocked(button("Run Payouts"));
    });
});

describe("PayoutDetailScreen", () => {
    it("shows a reader no control (AC-4)", async () => {
        await renderPatients(<PayoutDetailScreen id={mockPayoutId(127)} />, {
            email: READ_ONLY,
        });
        await screen.findByText("Payout information");
        expect(
            screen.queryByRole("button", { name: "Record Result" }),
        ).toBeNull();
    });

    it("sends nothing once a colleague recorded it (AC-5)", async () => {
        const user = await renderPatients(
            <PayoutDetailScreen id={mockPayoutId(127)} />,
        );
        await user.click(await findButton("Record Result"));
        const box = await dialog("Record payout result");
        const { payout } = finance().payouts.find(
            row => row.payout.id === mockPayoutId(127),
        )!;
        payout.status = "FAILED";
        payout.failureReason = "Account closed.";
        const saves = recordSaves();
        await user.click(box.getByRole("radio", { name: "Processed" }));
        await user.click(box.getByRole("button", { name: "Record Result" }));
        expect(
            await screen.findByText("This payout failed"),
        ).toBeInTheDocument();
        expect(saves).toEqual([]);
    });

    it("needs a reason for a failed payout", async () => {
        const user = await renderPatients(
            <PayoutDetailScreen id={mockPayoutId(127)} />,
        );
        await user.click(await findButton("Record Result"));
        const box = await dialog("Record payout result");
        const saves = recordSaves();
        await user.click(box.getByRole("radio", { name: "Failed" }));
        await user.click(box.getByRole("button", { name: "Record Result" }));
        expect(saves).toEqual([]);
        await user.type(box.getByLabelText(/Reason/), REASON_TEXT);
        await user.click(box.getByRole("button", { name: "Record Result" }));
        await waitFor(() => expect(saves).toHaveLength(1));
    });
});

describe("the payout list (AC-13)", () => {
    it("has no Disputed tab, and links the figure on hold to the disputed visits", async () => {
        await renderPatients(<PayoutsScreen />);
        const tabs = await screen.findAllByRole("tab");
        expect(tabs.map(tab => tab.textContent)).toEqual([
            "All",
            "Pending",
            "Processed",
            "Failed",
        ]);
        expect(
            await screen.findByRole("link", { name: "View disputed visits" }),
        ).toHaveAttribute(
            "href",
            "/finance/settlements?settlements_tab=disputed",
        );
    });

    it("exports the payouts on screen, with masked accounts only", async () => {
        const user = await renderPatients(<PayoutsScreen />);
        await screen.findByText("PAY-2026-00128");
        await user.click(screen.getByRole("tab", { name: "Failed" }));
        await waitFor(() =>
            expect(screen.queryByText("PAY-2026-00128")).toBeNull(),
        );
        await user.click(await findButton("Export this page"));
        const { filename, lines } = lastCsv();
        expect(filename).toBe("payouts.csv");
        expect(lines).toHaveLength(2);
        expect(lines[1]).toContain("PAY-2026-00126");
        expect(lines[1]).toContain("******8172");
        expect(lines[1]).toContain("The bank could not find this account.");
    });

    it("offers no export when there is nothing to export", async () => {
        finance().payouts = [];
        await renderPatients(<PayoutsScreen />);
        expect(await screen.findByText("No payouts yet")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Export this page" }),
        ).toBeNull();
    });
});

describe("the payout run window (AC-14)", () => {
    it("pays up to yesterday unless the admin chooses another day", async () => {
        const bodies = recordBodies<object>("/payouts/run");
        await startRun();
        await dialog("2 payouts created");
        expect(JSON.stringify(bodies)).toContain(dayFromToday(-1));
    });

    it("says so when nobody had pay waiting", async () => {
        finance().earnings = [];
        await startRun();
        const result = await dialog("No payouts were created");
        expect(result.getByText(/^No carer had pay waiting/)).toBeVisible();
    });
});

describe("one payout", () => {
    it("shows the masked account, and nothing the API does not have (AC-15)", async () => {
        await renderPatients(<PayoutDetailScreen id={mockPayoutId(127)} />);
        await screen.findByText("Payout information");
        expect(screen.getByText("******5209")).toBeVisible();
        expect(screen.getByRole("link", { name: "VIS-00164" })).toHaveAttribute(
            "href",
            `/finance/settlements/${mockVisitId(164)}`,
        );
        expect(screen.queryByText(/Transfer reference|Method/i)).toBeNull();
        expect(
            screen.queryByRole("button", { name: /bank|account/i }),
        ).toBeNull();
    });

    it("is not found when its id is unknown (AC-3)", async () => {
        await renderPatients(<PayoutDetailScreen id={mockPayoutId(999)} />);
        expect(await notFoundPage()).toBeVisible();
    });
});
