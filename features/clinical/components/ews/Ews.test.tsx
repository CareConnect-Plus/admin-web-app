import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    clinical,
    comeBack,
    failWith,
    figure,
    recordReads,
    recordSaves,
} from "@/features/clinical/components/clinical.test-utils";
import {
    button,
    dialog,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";

import { EwsDetailScreen } from "./EwsDetailScreen";
import { EwsScreen } from "./EwsScreen";

// covers: spec 0011 AC-4, AC-14 to AC-16, AC-24

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const PENDING = "Clinical thresholds pending sign off";

async function openSettings() {
    const user = await renderPatients(<EwsScreen />);
    await screen.findByText(PENDING);
    await user.click(button(/Threshold Settings/));
    const box = await dialog("Threshold settings");
    await box.findByLabelText(/Breach score/);
    return { user, box };
}
async function openScores(n: number) {
    const user = await renderPatients(
        <EwsDetailScreen patientId={mockPatientId(n)} />,
    );
    await screen.findByText("Score components");
    await settled();
    return user;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("EwsScreen", () => {
    it("shows the figures, with the saved hours in the hints", async () => {
        clinical().thresholds.dataGapHours = 36;
        await renderPatients(<EwsScreen />);
        expect(await screen.findByText(PENDING)).toBeVisible();
        expect(screen.getByText("Readings within 36 hours")).toBeVisible();
        expect(figure("Up-to-date Readings")).toHaveTextContent("3");
        expect(figure("Data gaps")).toHaveTextContent("2");
        expect(figure("Threshold breaches")).toHaveTextContent("2");
        expect(figure("Active monitored patients")).toHaveTextContent("5");
    });

    it("filters by tab and search together (AC-14)", async () => {
        const user = await renderPatients(<EwsScreen />);
        await screen.findByRole("link", { name: /Amina Okafor/ });
        const reads = recordReads();
        await user.click(screen.getByRole("tab", { name: "Threshold breach" }));
        await user.type(screen.getByLabelText(/Search/), "oluwole");
        await waitFor(() =>
            expect(reads.at(-1)).toBe(
                "/ews?status=THRESHOLD_BREACH&search=oluwole&page=0&size=6",
            ),
        );
        await waitFor(() =>
            expect(screen.queryByRole("link", { name: /Amina/ })).toBeNull(),
        );
        expect(screen.getByRole("link", { name: /Oluwole/ })).toBeVisible();
    });

    it("takes the scores off the screen once access is refused (AC-3)", async () => {
        await renderPatients(<EwsScreen />);
        await screen.findByRole("link", { name: /Amina Okafor/ });
        failWith("get", "/ews", 403, "PERMISSION_DENIED");
        failWith("get", "/ews/summary", 403, "PERMISSION_DENIED");
        comeBack();
        await waitFor(() =>
            expect(screen.queryByText(/Amina Okafor/)).toBeNull(),
        );
        expect(screen.queryByText(PENDING)).toBeNull();
    });

    it("saves no thresholds when the check fails (AC-24)", async () => {
        const { user, box } = await openSettings();
        const saves = recordSaves();
        failWith("get", "/ews/thresholds", 500);
        await user.click(box.getByRole("button", { name: "Save thresholds" }));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(clinical().thresholds.signedOff).toBe(false);
    });

    it("signs off unchanged thresholds once, then needs a change", async () => {
        const { user, box } = await openSettings();
        expect(box.getByText("Not saved yet.")).toBeVisible();
        expect(box.getByText(/apply to every patient/)).toBeVisible();
        expect(box.getByText(/Red Zone alerts keep their own/)).toBeVisible();
        await user.click(box.getByRole("button", { name: "Save thresholds" }));
        await waitFor(() => expect(screen.queryByText(PENDING)).toBeNull());
        expect(clinical().thresholds.signedOff).toBe(true);

        await user.click(button(/Threshold Settings/));
        const again = await dialog("Threshold settings");
        expect(await again.findByText(/Last saved by/)).toBeVisible();
        expect(
            again.getByRole("button", { name: "Save thresholds" }),
        ).toHaveAttribute("aria-disabled", "true");
    });

    it("keeps the API's ranges", async () => {
        const { user, box } = await openSettings();
        const saves = recordSaves();
        const [score, hours] = [
            box.getByLabelText(/Breach score/),
            box.getByLabelText(/Data gap/),
        ];
        await user.clear(score);
        await user.type(score, "21");
        await user.clear(hours);
        await user.type(hours, "169");
        await user.click(box.getByRole("button", { name: "Save thresholds" }));
        expect(
            await box.findByText("Enter a whole number from 1 to 20"),
        ).toBeVisible();
        expect(
            box.getByText("Enter a whole number of hours from 1 to 168"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("asks before replacing someone else's thresholds", async () => {
        const { user, box } = await openSettings();
        clinical().thresholds.breachScore = 9;
        const score = box.getByLabelText(/Breach score/);
        await user.clear(score);
        await user.type(score, "5");
        await user.click(box.getByRole("button", { name: "Save thresholds" }));
        const clash = within(await screen.findByRole("alertdialog"));
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() => expect(score).toHaveValue("9"));
        expect(clinical().thresholds.breachScore).toBe(9);

        await user.clear(score);
        await user.type(score, "5");
        await user.click(box.getByRole("button", { name: "Save thresholds" }));
        await waitFor(() => expect(clinical().thresholds.breachScore).toBe(5));
    });

    it("hides the settings without Configure", async () => {
        await renderPatients(<EwsScreen />, {
            email: "readonly@careconnect.test",
        });
        await screen.findByText(PENDING);
        expect(
            screen.queryByRole("button", { name: /Threshold Settings/ }),
        ).toBeNull();
    });
});

describe("EwsDetailScreen", () => {
    it("shows the total, the trend oldest first, and ten readings a page", async () => {
        const user = await openScores(128);
        expect(screen.getByText("7 points")).toBeVisible();
        expect(screen.getByText("Oxygen saturation")).toBeVisible();
        const bars = within(
            screen.getByRole("region", { name: "Score trend" }),
        ).getAllByRole("listitem");
        expect(bars.map(bar => bar.textContent?.[0])).toEqual(["3", "5", "7"]);

        const table = () =>
            within(
                screen.getByRole("table", {
                    name: "NEWS2 scores, newest first",
                }),
            ).getAllByRole("row");
        expect(table()).toHaveLength(11);
        await user.click(button("Next"));
        expect(table()).toHaveLength(5);
        expect(screen.queryByText(/may be too low/)).toBeNull();
        expect(screen.queryByText(/counts as a breach/)).toBeNull();
    });

    it("warns when readings are missing from the score", async () => {
        await openScores(125);
        expect(
            screen.getByText(
                "Scored from 5 of 7 readings, so it may be too low",
            ),
        ).toBeVisible();
        expect(screen.getByRole("cell", { name: "5 of 7" })).toBeVisible();
    });

    it("explains a low score that is still a breach", async () => {
        await openScores(127);
        expect(
            await screen.findByText(
                "One reading scored 3 points, which counts as a breach.",
            ),
        ).toBeVisible();
    });

    it("says when there are no readings", async () => {
        await openScores(118);
        expect(
            screen.getAllByText(/No readings in the last 90 days/).length,
        ).toBeGreaterThan(1);
    });

    it("shows the not found page for an unknown patient", async () => {
        await renderPatients(<EwsDetailScreen patientId="nobody" />);
        expect(await notFoundPage()).toBeVisible();
    });
});
