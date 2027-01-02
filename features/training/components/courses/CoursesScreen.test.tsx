import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    findButton,
    notFoundPage,
    READ_ONLY,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import {
    a11yProblems,
    courseNow,
    failWith,
    recordReads,
    recordSaves,
    training,
} from "@/features/training/components/training.test-utils";
import { mockActivity } from "@/mocks/fixtures/clinical";
import { MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { mockCourseId } from "@/mocks/fixtures/training";
import { server } from "@/mocks/node";

import { CourseDetailScreen } from "./CourseDetailScreen";
import { CoursesScreen } from "./CoursesScreen";

// covers: spec 0030 AC-1, AC-2, AC-5, AC-7, AC-9 to AC-11, AC-17

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

const DRAFT = 4;
const rows = () => within(screen.getByRole("table")).getAllByRole("link");
async function openList(email?: string) {
    const user = await renderPatients(<CoursesScreen />, { email });
    await settled();
    return user;
}
async function openCourse(n: number, email?: string) {
    const user = await renderPatients(
        <CourseDetailScreen courseId={mockCourseId(n)} />,
        { email },
    );
    await screen.findByRole("heading", { level: 1, name: courseNow(n).name });
    return user;
}
/** Presses the page's button, then the same one in the question. */
async function confirmMove(user: UserEvent, name: "Publish" | "Archive") {
    await user.click(button(name));
    const question = await dialog(`${name} course?`);
    await user.click(question.getByRole("button", { name }));
}

describe("LMS courses", () => {
    it("shows the API's figures and five courses to a page (AC-2)", async () => {
        const user = await openList();
        expect(screen.getByText("8 courses")).toBeVisible();
        expect(
            screen.getByText("Draft courses").nextElementSibling,
        ).toHaveTextContent("1");
        expect(rows()).toHaveLength(5);
        await user.click(button("Next"));
        await waitFor(() => expect(rows()).toHaveLength(3));
    });

    it("sends the tab, one staff type and the search together (AC-2)", async () => {
        const user = await openList();
        await user.click(button("Next"));
        await waitFor(() => expect(rows()).toHaveLength(3));
        const reads = recordReads();
        await user.click(screen.getByRole("tab", { name: "Active" }));
        await user.click(button(/Filters/));
        await choose(user, "Staff type", "Junior Carer");
        await user.click(button("Apply"));
        await user.type(screen.getByRole("searchbox"), "food");
        await waitFor(() => expect(rows()).toHaveLength(1));
        const sent = new URLSearchParams(reads.at(-1)!.split("?")[1]);
        expect(Object.fromEntries(sent)).toEqual({
            status: "ACTIVE",
            search: "food",
            staffTypeId: MOCK_STAFF_TYPES[1].id,
            page: "0",
            size: "5",
        });
    });

    it("keeps the list when only the figures fail (AC-17)", async () => {
        failWith("get", "/courses/summary", 500);
        await openList();
        expect(
            await screen.findByText("Could not load the course figures"),
        ).toBeVisible();
        expect(rows()).toHaveLength(5);
    });

    it("shows a reader no create link, even when empty (AC-1)", async () => {
        training().courses = [];
        await openList(READ_ONLY);
        expect(screen.getByText("No LMS course yet")).toBeVisible();
        expect(screen.queryByRole("link", { name: /Create/ })).toBeNull();
    });
});

describe("Course page", () => {
    it("opens a video in a new tab and a reading in place, as plain text", async () => {
        courseNow(1).materials[1].body = "<b>Plan</b> first";
        courseNow(1).materials.push({
            ...courseNow(1).materials[0],
            id: null,
            title: "Old link",
            videoUrl: "javascript:alert(1)",
        });
        const user = await openCourse(1);
        const video = screen.getByRole("link", { name: /^Open video/ });
        expect(video).toHaveAttribute("rel", "noopener noreferrer");
        expect(screen.getByText("Link cannot be opened")).toBeVisible();
        await user.click(button(/^Open reading/));
        expect(screen.getByText("<b>Plan</b> first")).toBeVisible();
        expect(screen.getByText("Completion rate: 85.7%", { exact: false }));
        await user.click(button("View assessment"));
        const sheet = within(await screen.findByRole("dialog"));
        expect(sheet.queryByRole("button", { name: /Edit|Delete/ })).toBeNull();
    });

    it("asks with the whole effect, then publishes once (AC-7)", async () => {
        courseNow(DRAFT).validityMonths = null;
        const user = await openCourse(DRAFT);
        const saves = recordSaves();
        await user.click(button("Publish"));
        const question = await dialog("Publish course?");
        expect(
            question.getByText(
                "Basic Life Support will be assigned to every active Senior Carer and Registered Nurse, due in 30 days. Certificate: Does not expire. They will be told now, and this cannot be taken back.",
            ),
        ).toBeVisible();
        expect(saves).toEqual([]);
        await user.click(question.getByRole("button", { name: "Publish" }));
        expect(await findButton("Archive")).toBeVisible();
        expect(saves).toEqual([`POST /courses/${mockCourseId(DRAFT)}/publish`]);
        expect(notify.success).toHaveBeenCalledTimes(1);
    });

    it("lists what a draft still needs, and sends nothing (AC-5)", async () => {
        Object.assign(courseNow(DRAFT), { description: null, questions: [] });
        const user = await openCourse(DRAFT);
        await user.click(button("Publish"));
        expect(notify.warning).toHaveBeenCalledWith(
            "Finish this course first",
            "It still needs a description and a question.",
        );
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("stops a publish when the content changed since the question (AC-10)", async () => {
        const user = await openCourse(DRAFT);
        const saves = recordSaves();
        await user.click(button("Publish"));
        const question = await dialog("Publish course?");
        courseNow(DRAFT).staffTypes = [];
        courseNow(DRAFT).history.unshift(mockActivity("UPDATED", "Helen A"));
        await user.click(question.getByRole("button", { name: "Publish" }));
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "This course was changed by Helen A",
                "Nothing was published. Check the newest version and try again.",
            ),
        );
        expect(saves).toEqual([]);
        expect(await screen.findByText("No staff types yet.")).toBeVisible();
    });

    it("says who archived it first, and sends nothing (AC-10)", async () => {
        const user = await openCourse(1);
        const saves = recordSaves();
        courseNow(1).status = "ARCHIVED";
        courseNow(1).history.unshift(mockActivity("ARCHIVED", "Helen A"));
        await confirmMove(user, "Archive");
        await waitFor(() =>
            expect(notify.warning.mock.calls[0]?.[0]).toBe(
                "Already archived by Helen A",
            ),
        );
        expect(saves).toEqual([]);
        // Archived is the end: nothing to press (AC-9).
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Archive" }),
            ).toBeNull(),
        );
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
    });

    it("sends nothing when the check before it fails (AC-10)", async () => {
        const user = await openCourse(1);
        const saves = recordSaves();
        failWith("get", "/courses/:id", 500);
        await confirmMove(user, "Archive");
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        expect(notify.error.mock.calls[0][0]).toBe("Nothing was saved");
        expect(saves).toEqual([]);
    });

    it("counts a 500 as lost and sends once (AC-11)", async () => {
        failWith("post", "/courses/:id/publish", 500);
        const user = await openCourse(DRAFT);
        const saves = recordSaves();
        await confirmMove(user, "Publish");
        await waitFor(() =>
            expect(notify.error.mock.calls[0]?.[0]).toBe(
                "We could not confirm this was saved.",
            ),
        );
        expect(saves).toHaveLength(1);
    });

    it("shows the server's own words when it refuses (AC-5)", async () => {
        failWith("post", "/courses/:id/publish", 400, "MATERIAL_REQUIRED");
        const user = await openCourse(DRAFT);
        await confirmMove(user, "Publish");
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith("Server words"),
        );
    });

    it("hides every action from a reader (AC-1)", async () => {
        await openCourse(1, READ_ONLY);
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
    });

    it("shows the not found page for an unknown course (AC-17)", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderPatients(<CourseDetailScreen courseId="nope" />);
        expect(await notFoundPage()).toBeVisible();
    });
});

describe("Accessibility", () => {
    it("finds no problems on the list", async () => {
        await openList();
        expect(await a11yProblems()).toEqual([]);
    });
    it("finds no problems on a course", async () => {
        await openCourse(1);
        expect(await a11yProblems()).toEqual([]);
    });
});

describe("Course list states (AC-17)", () => {
    it("offers a retry when the list fails, beside working figures", async () => {
        failWith("get", "/courses", 500);
        const user = await renderPatients(<CoursesScreen />);
        const retry = await findButton(/Try again|Retry/);
        expect(await screen.findByText("8 courses")).toBeVisible();
        server.resetHandlers();
        await user.click(retry);
        await waitFor(() => expect(rows()).toHaveLength(5));
    });

    it("says what an unfinished draft lacks, in place of blanks", async () => {
        Object.assign(courseNow(DRAFT), {
            description: null,
            staffTypes: [],
            contentTypes: [],
        });
        await openList();
        for (const text of [
            "No description yet",
            "No staff types yet",
            "No content yet",
        ])
            expect(screen.getByText(text)).toBeInTheDocument();
    });
});

describe("Course page, further cases", () => {
    it("archives once, after saying it cannot be undone (AC-9)", async () => {
        const user = await openCourse(1);
        const saves = recordSaves();
        await user.click(button("Archive"));
        const question = await dialog("Archive course?");
        expect(
            question.getByText(
                "Manual Handling leaves the carer app and the matrix. You cannot undo this here.",
            ),
        ).toBeVisible();
        expect(saves).toEqual([]);
        await user.click(question.getByRole("button", { name: "Archive" }));
        await waitFor(() =>
            expect(screen.queryByRole("link", { name: "Edit" })).toBeNull(),
        );
        expect(saves).toEqual([`POST /courses/${mockCourseId(1)}/archive`]);
        expect(courseNow(1).status).toBe("ARCHIVED");
    });

    it.each([
        ["Publish", DRAFT],
        ["Archive", 1],
    ] as const)("sends nothing when %s is cancelled", async (name, n) => {
        const user = await openCourse(n);
        const saves = recordSaves();
        await user.click(button(name));
        const question = await dialog(`${name} course?`);
        await user.click(question.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(saves).toEqual([]);
    });

    it("shows an archived course with nothing to press (AC-9)", async () => {
        await openCourse(5);
        expect(screen.getByText("Archived")).toBeVisible();
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
        for (const name of ["Publish", "Archive", "Restore"])
            expect(screen.queryByRole("button", { name })).toBeNull();
    });

    it("says there are no completions yet, never 0% (AC-17)", async () => {
        await openCourse(DRAFT);
        expect(screen.getByText("No completions yet")).toBeVisible();
        expect(screen.queryByText(/Completion rate: /)).toBeNull();
    });

    it("says who published it first, and sends nothing (AC-10)", async () => {
        const user = await openCourse(DRAFT);
        const saves = recordSaves();
        courseNow(DRAFT).status = "ACTIVE";
        courseNow(DRAFT).history.unshift(mockActivity("PUBLISHED", "Helen A"));
        await confirmMove(user, "Publish");
        await waitFor(() =>
            expect(notify.warning.mock.calls[0]?.[0]).toBe(
                "Already published by Helen A",
            ),
        );
        expect(saves).toEqual([]);
        expect(await findButton("Archive")).toBeVisible();
    });

    it("counts a 500 on an archive as lost and sends once (AC-11)", async () => {
        failWith("post", "/courses/:id/archive", 500);
        const user = await openCourse(1);
        const saves = recordSaves();
        await confirmMove(user, "Archive");
        await waitFor(() =>
            expect(notify.error.mock.calls[0]?.[0]).toBe(
                "We could not confirm this was saved.",
            ),
        );
        expect(saves).toHaveLength(1);
        expect(notify.success).not.toHaveBeenCalled();
    });
});
