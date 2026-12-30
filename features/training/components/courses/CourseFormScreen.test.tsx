import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    a11yProblems,
    renderAs,
} from "@/features/training/components/training.test-utils";
import {
    COURSES_STUB,
    readCoursesStub,
    setCoursesStub,
} from "@/features/training/stubs/courses";

import { CourseFormScreen, EditCourseScreen } from "./CourseFormScreen";

// covers: spec 0030 AC-3, AC-4, AC-5, Figma 4458:39081, 4458:39177, 4458:39303, 4458:39419 and 4458:38116 to 4458:38207

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const box = (name: string) => screen.getByRole("textbox", { name });
const button = (name: string) => screen.getByRole("button", { name });
const check = (name: string) => screen.getByRole("checkbox", { name });
const picker = () =>
    screen.getByLabelText<HTMLInputElement>(/Upload Course Content: /);
const file = (name: string) => new File(["x"], name);

async function pick(user: UserEvent, label: string, option: string) {
    await user.click(screen.getByLabelText(label));
    await user.click(await screen.findByRole("option", { name: option }));
}

async function fillBasics(user: UserEvent) {
    await user.type(box("Course Name"), "Safe Handling");
    await user.type(box("Course Description"), "Lift safely.");
    await pick(user, "Recertification Validity", "12 months");
    await user.click(check("Junior Carer"));
}

beforeEach(() => {
    setCoursesStub(COURSES_STUB);
    push.mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe("Create Training Course", () => {
    it("explains what is missing instead of saving", async () => {
        const user = renderAs(<CourseFormScreen />);
        await user.click(button("Create Course"));
        expect(await screen.findByText("Enter the course name")).toBeVisible();
        expect(
            screen.getByText("Choose at least one staff type"),
        ).toBeVisible();
        expect(
            screen.getByText("Choose at least one content type"),
        ).toBeVisible();
        await waitFor(() => expect(box("Course Name")).toHaveFocus());
        expect(readCoursesStub()).toHaveLength(COURSES_STUB.length);
    });

    it("uploads the file, then adds an active course first", async () => {
        const user = renderAs(<CourseFormScreen />);
        await fillBasics(user);
        await user.click(check("Document"));
        await user.upload(picker(), file("guide.pdf"));
        expect(await screen.findByText("100%")).toBeVisible();

        await user.click(button("Create Course"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/training/courses"),
        );
        expect(readCoursesStub()).toHaveLength(COURSES_STUB.length + 1);
        expect(readCoursesStub()[0]).toMatchObject({
            name: "Safe Handling",
            status: "ACTIVE",
            validityMonths: 12,
            staffTypes: ["junior-carer"],
            document: { name: "guide.pdf" },
            video: null,
            assessment: null,
        });
    });

    it("refuses the wrong type of file", async () => {
        const user = renderAs(<CourseFormScreen />);
        await user.click(check("Video"));
        fireEvent.change(picker(), { target: { files: [file("notes.txt")] } });
        expect(
            await screen.findByText("notes.txt is not a MP4, MOV, AVI file"),
        ).toBeVisible();
    });

    it("lets a failed upload be tried again", async () => {
        const online = vi
            .spyOn(navigator, "onLine", "get")
            .mockReturnValue(false);
        const user = renderAs(<CourseFormScreen />);
        await user.click(check("Video"));
        await user.upload(picker(), file("intro.mp4"));
        const again = await screen.findByRole("button", { name: "Try again" });

        online.mockReturnValue(true);
        await user.click(again);
        expect(await screen.findByText("100%")).toBeVisible();

        await user.click(button("Remove intro.mp4"));
        await waitFor(() => expect(picker()).toHaveFocus());
    });

    it("saves a draft with only a name, once something is typed", async () => {
        const user = renderAs(<CourseFormScreen />);
        expect(screen.getByRole("link", { name: "Cancel" })).toBeVisible();

        await user.type(box("Course Description"), "Later");
        await user.click(button("Save as Draft"));
        expect(await screen.findByText("Enter the course name")).toBeVisible();
        expect(push).not.toHaveBeenCalled();

        await user.type(box("Course Name"), "Oral Care");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(readCoursesStub()[0]).toMatchObject({
            name: "Oral Care",
            status: "DRAFT",
        });
    });
});

describe("Assessment questions", () => {
    it("adds, edits and deletes a question without sending the course", async () => {
        const user = renderAs(<CourseFormScreen />);
        await user.click(check("Assessment"));
        await user.click(button("Add assessment questions"));
        const sheet = await screen.findByRole("dialog");
        const inSheet = within(sheet);
        const press = (name: string) =>
            user.click(inSheet.getByRole("button", { name }));

        await press("Add Question");
        expect(
            await inSheet.findByText("Choose a question type"),
        ).toBeVisible();

        await pick(user, "Question type", "Single Choice");
        await user.type(box("Question Prompt"), "Which is safe?");
        await user.type(box("Option A"), "Rushing");
        await user.type(box("Option B"), "Planning");
        await press("Remove option D");
        await press("Remove option C");
        await pick(user, "Correct Answer", "Option B");
        await press("Add Question");

        expect(await inSheet.findByText("B. Planning")).toBeVisible();
        expect(inSheet.getByText("Correct answer")).toBeInTheDocument();
        expect(inSheet.queryByText("C.")).not.toBeInTheDocument();

        await press("Edit question 1");
        await user.type(await screen.findByLabelText("Option A"), " it");
        await press("Save Question");
        expect(await inSheet.findByText("A. Rushing it")).toBeVisible();

        await press("Delete question 1");
        expect(await inSheet.findByText("No questions yet.")).toBeVisible();
        // The sheet's own submit never reaches the course form behind it.
        expect(screen.queryByText("Enter the course name")).toBeNull();
    });
});

describe("Edit Training Course", () => {
    it("starts from the course and keeps it active", async () => {
        const user = renderAs(<EditCourseScreen courseId="manual-handling" />);
        expect(box("Course Name")).toHaveValue("Manual Handling");
        expect(button("View assessment questions")).toBeVisible();

        await user.clear(box("Pass Mark %"));
        await user.type(box("Pass Mark %"), "101");
        await user.click(button("Save Changes"));
        expect(
            await screen.findByText("Enter a whole number from 1 to 100"),
        ).toBeVisible();

        await user.clear(box("Pass Mark %"));
        await user.type(box("Pass Mark %"), "70");
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith(
                "/training/courses/manual-handling",
            ),
        );
        expect(readCoursesStub()[0]).toMatchObject({
            passMark: 70,
            status: "ACTIVE",
            video: { minutes: 12 },
        });
    });
});

describe("Course files", () => {
    const sized = (name: string, bytes: number) =>
        Object.defineProperty(file(name), "size", { value: bytes });

    it.each([
        ["Video", "clip.mp4", 500],
        ["Document", "guide.pdf", 100],
    ])("takes a %s up to its limit and no larger", async (type, name, max) => {
        const user = renderAs(<CourseFormScreen />);
        await user.click(check(type));

        await user.upload(picker(), sized(name, max * 1_000_000 + 1));
        expect(
            await screen.findByText(`${name} is larger than ${max}MB`),
        ).toBeVisible();
        expect(button("Create Course")).toBeVisible();
        expect(screen.queryByText("100%")).toBeNull();

        await user.upload(picker(), sized(name, max * 1_000_000));
        expect(await screen.findByText("100%")).toBeVisible();
        expect(screen.queryByText(/is larger than/)).toBeNull();
    });

    it("takes a dropped file, and refuses a dropped wrong type", async () => {
        const user = renderAs(<CourseFormScreen />);
        await user.click(check("Document"));
        const drop = (name: string) =>
            // The input covers the drop area, so a drop lands on it and bubbles.
            fireEvent.drop(picker(), { dataTransfer: { files: [file(name)] } });

        drop("photo.png");
        expect(await screen.findByText(/^photo.png is not a/)).toBeVisible();
        drop("guide.docx");
        expect(await screen.findByText("guide.docx")).toBeVisible();
        expect(await screen.findByText("100%")).toBeVisible();
    });
});

describe("Multiple choice questions", () => {
    async function openQuestion(user: UserEvent) {
        await user.click(check("Assessment"));
        await user.click(button("Add assessment questions"));
        const sheet = within(await screen.findByRole("dialog"));
        await pick(user, "Question type", "Multiple Choice");
        await user.type(box("Question Prompt"), "Which are safe?");
        for (const [name, text] of [
            ["Option A", "Planning"],
            ["Option B", "Rushing"],
            ["Option C", "Asking for help"],
        ])
            await user.type(box(name), text);
        await user.click(
            sheet.getByRole("button", { name: "Remove option D" }),
        );
        await user.click(screen.getByLabelText("Correct Answer"));
        await user.click(
            await screen.findByRole("option", { name: "Option A" }),
        );
        await user.click(screen.getByRole("option", { name: "Option C" }));
        await user.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
        return sheet;
    }

    it("keeps every right answer", async () => {
        const user = renderAs(<CourseFormScreen />);
        const sheet = await openQuestion(user);
        await user.click(sheet.getByRole("button", { name: "Add Question" }));

        expect(await sheet.findByText("Multiple Choice")).toBeVisible();
        const right = sheet
            .getAllByText("Correct answer")
            .map(mark => mark.closest("li")?.textContent);
        expect(right).toEqual([
            "A. PlanningCorrect answer",
            "C. Asking for helpCorrect answer",
        ]);
    });

    it("drops a removed option from the answers", async () => {
        const user = renderAs(<CourseFormScreen />);
        const sheet = await openQuestion(user);
        await user.click(
            sheet.getByRole("button", { name: "Remove option A" }),
        );
        await user.click(sheet.getByRole("button", { name: "Add Question" }));

        await sheet.findByText("Multiple Choice");
        expect(sheet.getAllByText("Correct answer")).toHaveLength(1);
        expect(sheet.getByText("B. Asking for help")).toBeVisible();
    });

    it("keeps one answer when changed to single choice", async () => {
        const user = renderAs(<CourseFormScreen />);
        const sheet = await openQuestion(user);
        await pick(user, "Question type", "Single Choice");
        await user.click(sheet.getByRole("button", { name: "Add Question" }));

        await sheet.findByText("Single Choice");
        expect(sheet.getAllByText("Correct answer")).toHaveLength(1);
    });
});

describe("Accessibility", () => {
    it("finds no problems with every module open and errors showing", async () => {
        const user = renderAs(<CourseFormScreen />);
        for (const type of ["Video", "Document", "Assessment"])
            await user.click(check(type));
        await user.click(button("Create Course"));
        await screen.findByText("Enter the course name");
        expect(await a11yProblems()).toEqual([]);
    });

    it("finds no problems in the questions sheet", async () => {
        const user = renderAs(<CourseFormScreen />);
        await user.click(check("Assessment"));
        await user.click(button("Add assessment questions"));
        const sheet = await screen.findByRole("dialog");
        await user.click(
            within(sheet).getByRole("button", { name: "Add Question" }),
        );
        await screen.findByText("Choose a question type");
        expect(await a11yProblems()).toEqual([]);
    });
});
