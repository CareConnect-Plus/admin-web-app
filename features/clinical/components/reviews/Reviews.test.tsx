import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { format, parseISO } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    NOTE,
    clinical,
    failWith,
    figure,
    recordReads,
    recordSaves,
} from "@/features/clinical/components/clinical.test-utils";
import { nextDueFrom } from "@/features/clinical/lib/reviewDates";
import {
    READ_ONLY,
    button,
    choose,
    dialog,
    findButton,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { formatDate } from "@/lib/format";
import { mockDay, mockReviewId } from "@/mocks/fixtures/clinical";
import { server } from "@/mocks/node";

import { ReviewDetailScreen } from "./ReviewDetailScreen";
import { ReviewsScreen } from "./ReviewsScreen";

// covers: spec 0011 AC-5, AC-17 to AC-20, AC-24

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const reviewNow = (n: number) =>
    clinical().reviews.find(({ review }) => review.id === mockReviewId(n))!;
const cards = () =>
    within(screen.getByRole("list", { name: "Clinical reviews" })).getAllByRole(
        "link",
    );

async function openList() {
    const user = await renderPatients(<ReviewsScreen />);
    await screen.findByRole("list", { name: "Clinical reviews" });
    await settled();
    return user;
}
async function openReview(n: number, email?: string) {
    const user = await renderPatients(
        <ReviewDetailScreen id={mockReviewId(n)} />,
        { email },
    );
    await screen.findByText("Review details");
    return user;
}

/** A day's button in the calendar, such as "Monday 1 February 2027". */
const dayName = (day: string) =>
    new RegExp(`\\b${format(parseISO(day), "d MMMM yyyy")}`);
/** Picks the day after the one the field holds, in the next month if needed. */
async function pickDay(user: UserEvent, day: string) {
    await user.click(screen.getByLabelText(/Due date/));
    const name = dayName(day);
    await screen.findByRole("grid");
    if (!screen.queryByRole("button", { name }))
        await user.click(button(/next month/i));
    await user.click(await findButton(name));
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("ReviewsScreen", () => {
    it("shows the figures, and filters by tab and cycle", async () => {
        const user = await openList();
        expect(figure("Total scheduled")).toHaveTextContent("3");
        expect(figure("Overdue reviews")).toHaveTextContent("1");
        expect(cards()).toHaveLength(4);

        const reads = recordReads();
        await user.click(screen.getByRole("tab", { name: "Upcoming" }));
        await waitFor(() => expect(cards()).toHaveLength(2)); // With "Due soon".
        await user.click(button(/Filters/));
        await choose(user, "Review cycle", "Monthly");
        await user.click(button("Apply"));
        await waitFor(() => expect(cards()).toHaveLength(1));
        expect(reads.at(-1)).toBe(
            "/reviews?status=UPCOMING&page=0&size=6&cycle=MONTHLY",
        );
    });

    it("searches by patient, and keeps the search out of the URL (AC-2, AC-17)", async () => {
        const onUrlUpdate = vi.fn();
        const user = await renderPatients(<ReviewsScreen />, { onUrlUpdate });
        await screen.findByRole("list", { name: "Clinical reviews" });
        await user.type(screen.getByLabelText(/Search/), "musa");
        await waitFor(() => expect(cards()).toHaveLength(1));
        expect(cards()[0]).toHaveAccessibleName("Musa Ibrahim, 2-week review");
        for (const [{ queryString }] of onUrlUpdate.mock.calls)
            expect(queryString).not.toContain("musa");
    });

    it("hides Schedule Review from a reader (AC-4)", async () => {
        await renderPatients(<ReviewsScreen />, { email: READ_ONLY });
        await screen.findByRole("list", { name: "Clinical reviews" });
        expect(
            screen.queryByRole("button", { name: "Schedule Review" }),
        ).toBeNull();
    });

    it("sends nothing until the schedule is filled in (AC-18)", async () => {
        const user = await openList();
        const saves = recordSaves();
        await user.click(button("Schedule Review"));
        const box = await dialog("Schedule Review");
        await user.click(box.getByRole("button", { name: "Schedule Review" }));
        expect(await box.findByText("Choose a patient")).toBeVisible();
        expect(box.getByText("Choose a review cycle")).toBeVisible();
        expect(
            box.getByText("Enter the overdue alert threshold"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    const fill = async (
        user: Awaited<ReturnType<typeof openList>>,
        patient: string,
        cycle: string,
    ) => {
        await user.click(button("Schedule Review"));
        const box = await dialog("Schedule Review");
        await waitFor(() =>
            expect(box.queryByText("Loading patients…")).toBeNull(),
        );
        await choose(user, "Patient*", patient).catch(() =>
            choose(user, "Patient", patient),
        );
        await user.click(box.getByRole("radio", { name: cycle }));
        await user.type(box.getByLabelText(/Overdue Alert Threshold/), "7");
        return box;
    };

    it("schedules a review, due one cycle from today", async () => {
        const user = await openList();
        const box = await fill(user, "Uche Okonkwo · PC-000119", "Monthly");
        const due = nextDueFrom(mockDay(0), "MONTHLY");
        expect(box.getByLabelText(/Due Date/)).toHaveTextContent(
            formatDate(due),
        );
        // The date follows the cycle until one is picked.
        await user.click(box.getByRole("radio", { name: "2-week" }));
        expect(box.getByLabelText(/Due Date/)).toHaveTextContent(
            formatDate(nextDueFrom(mockDay(0), "TWO_WEEK")),
        );
        await user.click(box.getByRole("button", { name: "Schedule Review" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await waitFor(() => expect(cards()).toHaveLength(5));
        expect(clinical().reviews[0].review).toMatchObject({
            patientName: "Uche Okonkwo",
            cycle: "TWO_WEEK",
            dueOn: nextDueFrom(mockDay(0), "TWO_WEEK"),
            overdueAfterDays: 7,
        });
    });

    it("explains why a second review with the same cycle is refused", async () => {
        const user = await openList();
        const box = await fill(user, "Amina Okafor · PC-000128", "Monthly");
        await user.click(box.getByRole("button", { name: "Schedule Review" }));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "This patient already has an open monthly review. Complete it first, or choose another cycle.",
            ),
        );
        expect(box.getByRole("radio", { name: "Monthly" })).toBeChecked();
    });
});

describe("ReviewDetailScreen", () => {
    it("completes a review with a note, and says when the next is due", async () => {
        const user = await openReview(1);
        expect(screen.queryByRole("checkbox")).toBeNull();
        await user.type(screen.getByLabelText(/Review Note/), NOTE);
        await user.click(button("Complete Review"));
        expect(await screen.findByText("Completed by")).toBeVisible();
        expect(notify.success).toHaveBeenCalledWith(
            "Review completed",
            `The next one is due ${formatDate(nextDueFrom(mockDay(0), "MONTHLY"))}.`,
        );
        expect(
            screen.queryByRole("button", { name: "Save settings" }),
        ).toBeNull();
    });

    it("does not complete a review a colleague completed", async () => {
        const user = await openReview(1);
        const saves = recordSaves();
        Object.assign(reviewNow(1).review, {
            status: "COMPLETED",
            reviewNote: "Their note",
            completedByName: "Helen Adeyemi",
        });
        await user.type(screen.getByLabelText(/Review Note/), NOTE);
        await user.click(button("Complete Review"));
        expect(await screen.findByText("Their note")).toBeVisible();
        expect(saves).toEqual([]);
        expect(notify.warning).toHaveBeenCalledWith(
            "Already decided by Helen Adeyemi",
            expect.any(String),
        );
    });

    it("keeps an old out of range value, but not a new one", async () => {
        const user = await openReview(2);
        const days = screen.getByLabelText(/Overdue alert threshold/);
        const notes = screen.getByLabelText(/Notes/);
        expect(days).toHaveValue("45");
        expect(button("Save settings")).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        await user.type(notes, "Ask about sleep.");
        await user.click(button("Save settings"));
        await waitFor(() =>
            expect(reviewNow(2).review.notes).toBe("Ask about sleep."),
        );
        expect(reviewNow(2).review).toMatchObject({
            overdueAfterDays: 45,
            cycle: "QUARTERLY",
        });

        await user.clear(days);
        await user.type(days, "46");
        await user.click(button("Save settings"));
        expect(
            await screen.findByText(
                "Enter a whole number of days from 1 to 30",
            ),
        ).toBeVisible();
    });

    it("moves the due date and keeps the old 45 overdue days (AC-20)", async () => {
        const user = await openReview(2);
        await pickDay(user, mockDay(41));
        await user.click(button("Save settings"));
        await waitFor(() =>
            expect(reviewNow(2).review).toMatchObject({
                dueOn: mockDay(41),
                overdueAfterDays: 45,
            }),
        );
    });

    it("keeps a past due date, but offers no other past day (AC-20)", async () => {
        const user = await openReview(3);
        await user.click(screen.getByLabelText(/Due date/));
        expect(await findButton(dayName(mockDay(0)))).toBeEnabled();
        // Yesterday is not on show when today starts the month.
        const yesterday = screen.queryByRole("button", {
            name: dayName(mockDay(-1)),
        });
        if (yesterday) expect(yesterday).toBeDisabled();
        await user.keyboard("{Escape}");

        await user.type(screen.getByLabelText(/Notes/), "Call first.");
        await user.click(button("Save settings"));
        await waitFor(() =>
            expect(reviewNow(3).review).toMatchObject({
                dueOn: mockDay(-12),
                notes: "Call first.",
            }),
        );
    });

    it("sends nothing for a short note or a failed check (AC-5, AC-19)", async () => {
        const user = await openReview(1);
        const saves = recordSaves();
        const field = screen.getByLabelText(/Review Note/);
        await user.type(field, "Too short");
        await user.click(button("Complete Review"));
        expect(
            await screen.findByText("Write at least 20 characters"),
        ).toBeVisible();

        failWith("get", "/reviews/:id", 500);
        await user.clear(field);
        await user.type(field, NOTE);
        await user.click(button("Complete Review"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(field).toHaveValue(NOTE);
    });

    it("asks before replacing someone else's settings", async () => {
        const user = await openReview(1);
        reviewNow(1).review.overdueAfterDays = 9;
        await user.type(screen.getByLabelText(/Notes/), " More.");
        await user.click(button("Save settings"));
        const clash = within(await screen.findByRole("alertdialog"));
        await user.click(clash.getByRole("button", { name: "Save anyway" }));
        await waitFor(() =>
            expect(reviewNow(1).review).toMatchObject({
                overdueAfterDays: 7,
                notes: "Check blood pressure trend. More.",
            }),
        );
    });

    it("offers only Reload once the review is completed", async () => {
        const user = await openReview(1);
        reviewNow(1).review.status = "COMPLETED";
        await user.type(screen.getByLabelText(/Notes/), " More.");
        await user.click(button("Save settings"));
        const clash = within(await screen.findByRole("alertdialog"));
        expect(clash.queryByRole("button", { name: "Save anyway" })).toBeNull();
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Save settings" }),
            ).toBeNull(),
        );
    });

    it("shows a reader the settings with no controls", async () => {
        await openReview(1, READ_ONLY);
        expect(screen.getByText("7 days past due date")).toBeVisible();
        expect(screen.queryByRole("textbox")).toBeNull();
    });

    it("shows the not found page for an unknown review", async () => {
        await renderPatients(<ReviewDetailScreen id="nothing" />);
        expect(await notFoundPage()).toBeVisible();
    });
});
