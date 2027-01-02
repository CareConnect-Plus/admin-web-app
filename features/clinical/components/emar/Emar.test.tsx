import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    NOTE,
    clinical,
    doseNow,
    failWith,
    figure,
    loseAnswer,
    recordReads,
    recordSaves,
    valueOf,
} from "@/features/clinical/components/clinical.test-utils";
import {
    READ_ONLY,
    button,
    dialog,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { formatDate } from "@/lib/format";
import {
    mockDay,
    mockDoseId,
    mockInteraction,
} from "@/mocks/fixtures/clinical";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";

import { EmarDetailScreen } from "./EmarDetailScreen";
import { EmarScreen } from "./EmarScreen";

// covers: spec 0011 AC-3, AC-5, AC-9 to AC-13

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const rows = () =>
    within(screen.getByRole("table", { name: "Medication doses" }))
        .getAllByRole("row")
        .slice(1);
const note = () => screen.getByLabelText(/Review Note/);

async function openDose(n: number, email?: string) {
    const user = await renderPatients(<EmarDetailScreen id={mockDoseId(n)} />, {
        email,
    });
    await screen.findByText("Medication details");
    return user;
}
async function openList() {
    const user = await renderPatients(<EmarScreen />);
    await screen.findByRole("link", { name: /Amina Okafor/ });
    await settled();
    return user;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
    server.events.removeAllListeners();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("EmarScreen", () => {
    it("opens on all dates with today's figures", async () => {
        const reads = recordReads();
        await openList();
        expect(reads).toContain("/emar?page=0&size=6");
        expect(rows()).toHaveLength(6);
        expect(figure("Scheduled doses")).toHaveTextContent("5");
        expect(figure("Administered")).toHaveTextContent("1");
        expect(figure("Missed doses")).toHaveTextContent("1");
        expect(figure("Pending interaction flags")).toHaveTextContent("2");
        expect(screen.queryByRole("button", { name: /Threshold/ })).toBeNull();
    });

    it("filters by scheduled day and search, and shows each day (AC-9)", async () => {
        const reads = recordReads();
        const day = mockDay(-1);
        const user = await renderPatients(<EmarScreen />, {
            search: `?emar_range=${day}_${day}`,
        });
        await screen.findByRole("link", { name: /Ngozi Nwosu/ });
        expect(reads).toContain(`/emar?page=0&size=6&from=${day}&to=${day}`);
        expect(rows()).toHaveLength(2);
        for (const row of rows())
            expect(row).toHaveTextContent(formatDate(day));

        await user.type(screen.getByLabelText(/Search/), "halima");
        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(rows()[0]).toHaveTextContent("Halima Yusuf");
    });

    it("opens the Blocked tab from the banner", async () => {
        const user = await openList();
        await user.click(button(/Review blocked doses/));
        await waitFor(() => expect(rows()).toHaveLength(3));
        expect(screen.getByRole("tab", { name: "Blocked" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
        expect(
            screen.getByText(/This list can include doses already decided/),
        ).toBeVisible();
    });

    describe("while it stays open", () => {
        const pass = (seconds: number) =>
            act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
        const openWithClock = async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            clinical().doses = clinical().doses.filter(
                ({ dose }) => dose.status !== "BLOCKED",
            );
            await renderPatients(<EmarScreen />);
            await screen.findByRole("link", { name: /Oluwole Adeyemi/ });
            await settled();
            expect(screen.queryByText(/awaiting a clinician/)).toBeNull();
        };

        it("shows a newly blocked dose within a minute", async () => {
            await openWithClock();
            const dose = doseNow(123);
            dose.dose.status = "BLOCKED";
            dose.interaction = mockInteraction(123);
            await pass(61);
            expect(
                await screen.findByText(
                    "1 interaction awaiting a clinician’s decision",
                ),
            ).toBeVisible();
        });

        it("asks for nothing while the browser tab is hidden", async () => {
            await openWithClock();
            vi.spyOn(document, "visibilityState", "get").mockReturnValue(
                "hidden",
            );
            const reads = recordReads();
            await pass(200);
            expect(reads).toEqual([]);
        });

        it("says so when a refresh fails, then keeps trying", async () => {
            await openWithClock();
            failWith("get", "/emar/summary", 500);
            await pass(61);
            expect(
                await screen.findByText("This page could not refresh"),
            ).toBeVisible();
            expect(screen.getByText(/was last updated/)).toBeVisible();
            server.resetHandlers();
            await pass(61);
            await waitFor(() =>
                expect(
                    screen.queryByText("This page could not refresh"),
                ).toBeNull(),
            );
        });

        it("stops, and hides the doses, once access is refused", async () => {
            await openWithClock();
            failWith("get", "/emar", 403, "PERMISSION_DENIED");
            failWith("get", "/emar/summary", 403, "PERMISSION_DENIED");
            await pass(61);
            await waitFor(() =>
                expect(screen.queryByText(/Oluwole/)).toBeNull(),
            );
            const reads = recordReads();
            await pass(200);
            expect(reads).toEqual([]);
        });
    });
});

describe("EmarDetailScreen", () => {
    it("shows the dose, its interaction and a link to the patient's eMAR", async () => {
        await openDose(120);
        expect(valueOf("Medication schedule")).toHaveTextContent("Once daily");
        expect(valueOf("Route")).toHaveTextContent("Oral");
        expect(
            screen.getByText(/raises the risk of serious bleeding/),
        ).toBeVisible();
        expect(screen.getByText(/took ibuprofen this morning/)).toBeVisible();
        expect(
            screen.getByRole("link", { name: /Open patient eMAR/ }),
        ).toHaveAttribute("href", `/patients/${mockPatientId(128)}?tab=emar`);
    });

    it("shows the not found page for an unknown dose", async () => {
        await renderPatients(<EmarDetailScreen id="nothing" />);
        expect(await notFoundPage()).toBeVisible();
    });

    it("sends nothing without a choice and a long enough note", async () => {
        const user = await openDose(120);
        const saves = recordSaves();
        for (const option of screen.getAllByRole("radio"))
            expect(option).not.toBeChecked();
        await user.type(note(), "Short");
        await user.click(button("Save decision"));
        expect(
            await screen.findByText("Choose to approve or withhold the dose"),
        ).toBeVisible();
        expect(screen.getByText("Write at least 20 characters")).toBeVisible();
        expect(screen.getByText("This note goes to the carer.")).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("approves only after a dialog that names the dose", async () => {
        const user = await openDose(120);
        const saves = recordSaves();
        await user.click(screen.getByRole("radio", { name: /Approve/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        const box = await dialog("Approve this dose?");
        expect(
            box.getByText(/Warfarin to Amina Okafor · PC-000128/),
        ).toBeVisible();
        expect(box.getByText(/Warning: Warfarin with ibuprofen/)).toBeVisible();
        expect(saves).toEqual([]);

        await user.click(box.getByRole("button", { name: "Approve dose" }));
        expect(await screen.findByText("Decided by")).toBeVisible();
        expect(doseNow(120).interaction).toMatchObject({
            status: "APPROVED",
            reviewNote: NOTE,
        });
        expect(saves).toHaveLength(1);
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
    });

    it("withholds without a dialog", async () => {
        const user = await openDose(120);
        await user.click(screen.getByRole("radio", { name: /Withhold/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        expect(
            (await screen.findAllByText("Withheld by a clinician"))[0],
        ).toBeVisible();
        expect(doseNow(120).interaction?.status).toBe("WITHHOLD");
    });

    it("sends nothing when the approval is cancelled (AC-12)", async () => {
        const user = await openDose(120);
        const saves = recordSaves();
        await user.click(screen.getByRole("radio", { name: /Approve/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        const box = await dialog("Approve this dose?");
        await user.click(box.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(saves).toEqual([]);
        expect(note()).toHaveValue(NOTE);
        expect(doseNow(120).interaction?.status).toBe("PENDING");
    });

    it("sends no decision, and keeps the note, when the check fails (AC-5)", async () => {
        const user = await openDose(120);
        const saves = recordSaves();
        failWith("get", "/emar/:id", 500);
        await user.click(screen.getByRole("radio", { name: /Withhold/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(note()).toHaveValue(NOTE);
    });

    it("never repeats a decision whose answer was lost", async () => {
        const user = await openDose(120);
        const saves = recordSaves();
        loseAnswer("post", "/emar/:id/interaction");
        await user.click(screen.getByRole("radio", { name: /Withhold/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                "Check the record before trying again.",
            ),
        );
        expect(saves).toHaveLength(1);
        expect(note()).toHaveValue(NOTE);
    });

    it("lets a dose with no patient be withheld, not approved (AC-12)", async () => {
        Object.assign(doseNow(120).dose, {
            patientName: null,
            patientCode: null,
        });
        await openDose(120);
        expect(screen.getByRole("radio", { name: /Approve/ })).toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });

    it("drops an approval when a colleague withheld it meanwhile", async () => {
        const user = await openDose(120);
        const saves = recordSaves();
        await user.click(screen.getByRole("radio", { name: /Approve/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        const box = await dialog("Approve this dose?");
        Object.assign(doseNow(120).interaction!, {
            status: "WITHHOLD",
            reviewNote: "Their reason",
            reviewedBy: "Helen Adeyemi",
        });
        await user.click(box.getByRole("button", { name: "Approve dose" }));
        expect(await screen.findByText("Their reason")).toBeVisible();
        expect(saves).toEqual([]);
        expect(notify.warning).toHaveBeenCalledWith(
            "Already decided by Helen Adeyemi",
            expect.any(String),
        );
    });

    it("lets a dose with no medication be withheld, not approved", async () => {
        const user = await openDose(124);
        expect(screen.getByText("No warning text recorded")).toBeVisible();
        expect(screen.queryByText("Carer's note")).toBeNull();
        expect(screen.getByRole("radio", { name: /Approve/ })).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        await user.click(screen.getByRole("radio", { name: /Withhold/ }));
        await user.type(note(), NOTE);
        await user.click(button("Save decision"));
        await waitFor(() =>
            expect(doseNow(124).interaction?.status).toBe("WITHHOLD"),
        );
    });

    it("takes a follow up note on a missed dose more than once", async () => {
        const user = await openDose(122);
        expect(screen.getByText("2 consecutive missed doses")).toBeVisible();
        expect(valueOf("Reason")).toHaveTextContent("Patient asleep");
        const field = () => screen.getByLabelText(/Record Follow-up Action/);
        await user.type(field(), "Too short");
        await user.click(button("Save Follow-up"));
        expect(
            await screen.findByText("Write at least 10 characters"),
        ).toBeVisible();

        for (const text of ["Called the family", "Spoke to the carer"]) {
            await user.clear(field());
            await user.type(field(), text);
            await user.click(button("Save Follow-up"));
            await waitFor(() => expect(field()).toHaveValue(""));
            expect(screen.getByText(text)).toBeVisible(); // In the history.
        }
        expect(screen.queryByText(/Closed|Open ·/)).toBeNull();
    });

    it("hides the forms from a reader", async () => {
        await openDose(120, READ_ONLY);
        expect(screen.queryByRole("radio")).toBeNull();
        expect(screen.queryByRole("button", { name: /Save/ })).toBeNull();
    });
});
