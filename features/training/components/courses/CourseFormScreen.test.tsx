import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    findButton,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import {
    a11yProblems,
    courseNow,
    failWith,
    loseAnswer,
    recordBodies,
    recordSaves,
    training,
} from "@/features/training/components/training.test-utils";
import type { CourseInput } from "@/features/training/types";
import { MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { mockCourseId } from "@/mocks/fixtures/training";
import { server } from "@/mocks/node";

import { CourseFormScreen, EditCourseScreen } from "./CourseFormScreen";

// covers: spec 0030 AC-3 to AC-11

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => router,
}));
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
const box = (name: string) => screen.getByRole("textbox", { name });
const fill = async (user: UserEvent, name: string, text: string) => {
    await user.clear(box(name));
    await user.click(box(name));
    await user.paste(text);
};
const gone = (role: string) =>
    waitFor(() => expect(screen.queryByRole(role)).toBeNull());

async function openNew() {
    const user = await renderPatients(<CourseFormScreen />);
    await screen.findByRole("checkbox", { name: "Junior Carer" });
    return user;
}
async function openEdit(n: number) {
    const user = await renderPatients(
        <EditCourseScreen courseId={mockCourseId(n)} />,
    );
    await screen.findByRole("heading", { name: "Edit Training Course" });
    await screen.findByRole("checkbox", { name: "Junior Carer" });
    return user;
}
async function addMaterial(
    user: UserEvent,
    title: string,
    { link, text }: { link?: string; text?: string },
) {
    await user.click(button("Add material"));
    const sheet = await dialog("Add material");
    await fill(user, "Title", title);
    if (text) {
        await user.click(sheet.getByRole("radio", { name: "Reading" }));
        await fill(user, "Reading text", text);
    } else await fill(user, "Video link", link!);
    await user.click(sheet.getByRole("button", { name: "Add Material" }));
    return sheet;
}
async function addQuestion(user: UserEvent) {
    await user.click(button("Add assessment questions"));
    const sheet = await dialog("Assessment Questions");
    const press = (name: string) =>
        user.click(sheet.getByRole("button", { name }));
    await fill(user, "Question Prompt", "Which is safe?");
    await fill(user, "Option A", "Rushing");
    await fill(user, "Option B", "Planning");
    await press("Remove option D");
    await press("Remove option C");
    await choose(user, "Correct Answer", "Option B");
    await press("Add Question");
    await sheet.findByText("B. Planning");
    await press("Done");
    await gone("dialog");
}
async function fillCourse(user: UserEvent) {
    await fill(user, "Course Name", "Safe Lifting");
    await fill(user, "Course Description", "Lift safely.");
    await choose(user, "Recertification Validity", "12 months");
    await user.click(screen.getByRole("checkbox", { name: "Junior Carer" }));
    await addMaterial(user, "Intro", { link: "https://v.example.com/1" });
    await gone("dialog");
    await addQuestion(user);
}
const answer = async (user: UserEvent, title: string, name: string) =>
    user.click((await dialog(title)).getByRole("button", { name }));

describe("Create Training Course", () => {
    it("shows each problem beside its field and sends nothing (AC-5)", async () => {
        const user = await openNew();
        const saves = recordSaves();
        await user.click(button("Create Course"));
        for (const text of [
            "Enter the course name",
            "Enter a course description",
            "Choose how long the certificate lasts",
            "Choose at least one staff type",
            "Add at least one video or reading",
            "Add at least one question",
        ])
            expect(await screen.findByText(text)).toBeVisible();
        await waitFor(() => expect(box("Course Name")).toHaveFocus());
        expect(box("Pass Mark %")).toHaveValue("80");
        expect(box("Attempts Allowed")).toHaveValue("3");
        expect(saves).toEqual([]);
    });

    it("publishes ordered materials with one question and one request (AC-3, AC-5, AC-7)", async () => {
        const user = await openNew();
        const bodies = recordBodies<CourseInput>();
        await fillCourse(user);
        await addMaterial(user, "Lifting", { link: "https://v.example.com/2" });
        await gone("dialog");
        await addMaterial(user, "Guide", { text: "Bend your knees." });
        await gone("dialog");

        await user.click(button("Move Guide up"));
        expect(screen.getByText("Guide is now 2 of 3")).toBeInTheDocument();
        expect(button("Move Guide up")).toHaveFocus();
        await user.click(button("Move Intro down"));
        await waitFor(() => expect(button("Move Intro down")).toHaveFocus());

        await user.click(button("Create Course"));
        await answer(user, "Publish course?", "Publish");
        await waitFor(() =>
            expect(router.push).toHaveBeenCalledWith("/training/courses"),
        );
        expect(bodies).toEqual([
            {
                name: "Safe Lifting",
                description: "Lift safely.",
                validityMonths: 12,
                staffTypeIds: [MOCK_STAFF_TYPES[1].id],
                materials: [
                    { title: "Guide", type: "TEXT", body: "Bend your knees." },
                    {
                        title: "Intro",
                        type: "VIDEO",
                        videoUrl: "https://v.example.com/1",
                    },
                    {
                        title: "Lifting",
                        type: "VIDEO",
                        videoUrl: "https://v.example.com/2",
                    },
                ],
                questions: [
                    {
                        prompt: "Which is safe?",
                        options: ["Rushing", "Planning"],
                        correctIndex: 1,
                    },
                ],
                passMark: 80,
                maxAttempts: 3,
                publish: true,
            },
        ]);
    });

    it.each(["javascript:alert(1)", "http://v.example.com/1"])(
        "refuses the link %s (AC-3)",
        async link => {
            const user = await openNew();
            const sheet = await addMaterial(user, "Intro", { link });
            expect(
                await sheet.findByText(
                    "Enter a link that starts with https://",
                ),
            ).toBeVisible();
        },
    );

    it("saves a draft with only a name, and no publish question (AC-5)", async () => {
        const user = await openNew();
        const bodies = recordBodies<CourseInput>();
        await fill(user, "Course Name", "Oral Care");
        await user.clear(box("Pass Mark %"));
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(router.push).toHaveBeenCalled());
        expect(bodies).toEqual([
            {
                name: "Oral Care",
                staffTypeIds: [],
                materials: [],
                questions: [],
                maxAttempts: 3,
                publish: false,
            },
        ]);
    });

    it("still checks a number typed on a draft (AC-5)", async () => {
        const user = await openNew();
        const saves = recordSaves();
        await fill(user, "Course Name", "Oral Care");
        await fill(user, "Pass Mark %", "101");
        await user.click(button("Save as Draft"));
        expect(
            await screen.findByText("Enter a whole number from 1 to 100"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("shows a refusal above the buttons and keeps the form (AC-5)", async () => {
        failWith("post", "/courses", 409, "QUESTION_REQUIRED");
        const user = await openNew();
        await fill(user, "Course Name", "Oral Care");
        await user.click(button("Save as Draft"));
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Server words",
        );
        expect(box("Course Name")).toHaveValue("Oral Care");
    });

    it("looks for the course after a lost create, then asks (AC-11)", async () => {
        loseAnswer("post", "/courses");
        const user = await openNew();
        const saves = recordSaves();
        await fill(user, "Course Name", "Oral Care");
        await user.click(button("Save as Draft"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this course was saved.",
                "Check the course list before trying again.",
            ),
        );
        expect(saves).toHaveLength(1);
        expect(box("Course Name")).toHaveValue("Oral Care");

        // It had been saved after all.
        training().courses.unshift({
            ...courseNow(DRAFT),
            id: mockCourseId(99),
            name: " oral care",
            createdAt: new Date().toISOString(),
        });
        await user.click(await findButton("Save as Draft"));
        const question = within(
            await screen.findByRole("alertdialog", {
                name: "A course with this name already exists",
            }),
        );
        await user.click(question.getByRole("button", { name: "Open it" }));
        await waitFor(() =>
            expect(router.push).toHaveBeenCalledWith(
                `/training/courses/${mockCourseId(99)}`,
            ),
        );
        expect(saves).toHaveLength(1);
    });

    it("sends nothing when that search fails (AC-11)", async () => {
        failWith("post", "/courses", 503);
        const user = await openNew();
        const saves = recordSaves();
        await fill(user, "Course Name", "Oral Care");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        failWith("get", "/courses", 500);
        await user.click(await findButton("Save as Draft"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(2));
        expect(notify.error.mock.calls[1][0]).toBe("Nothing was saved");
        expect(saves).toHaveLength(1);
    });
});

describe("Edit Training Course", () => {
    it("sends back all it was given, and publish true (AC-6, AC-8)", async () => {
        const course = courseNow(1);
        course.validityMonths = 18;
        course.staffTypes.push({ id: "old-type", name: "Night Carer" });
        course.materials[0].videoUrl = "http://old.example.com";
        course.questions[0].options.push("A fifth option");
        course.maxAttempts = 20;
        const { materials, questions } = structuredClone(course);
        const user = await openEdit(1);
        expect(screen.getByText("18 months")).toBeVisible();
        expect(
            screen.getByRole("checkbox", { name: "Night Carer" }),
        ).toBeChecked();
        const bodies = recordBodies<CourseInput>();
        await fill(user, "Course Name", "Safer Handling");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(router.push).toHaveBeenCalled());
        expect(bodies).toHaveLength(1);
        expect(bodies[0]).toMatchObject({
            name: "Safer Handling",
            validityMonths: 18,
            maxAttempts: 20,
            publish: true,
            questions,
        });
        expect(bodies[0].staffTypeIds).toContain("old-type");
        expect(bodies[0].materials).toEqual(
            materials.map(item =>
                Object.fromEntries(
                    Object.entries(item).filter(([, value]) => value !== null),
                ),
            ),
        );
        expect(courseNow(1).status).toBe("ACTIVE");
    });

    it("keeps a material's id when its kind changes (AC-3)", async () => {
        const { id } = courseNow(DRAFT).materials[0];
        const user = await openEdit(DRAFT);
        const bodies = recordBodies<CourseInput>();
        await user.click(button("Edit Basic Life Support video"));
        const sheet = await dialog("Edit material");
        await user.click(sheet.getByRole("radio", { name: "Reading" }));
        await fill(user, "Reading text", "Call for help.");
        await user.click(sheet.getByRole("button", { name: "Save Material" }));
        await gone("dialog");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].materials![0]).toEqual({
            id,
            title: "Basic Life Support video",
            type: "TEXT",
            minutes: 12,
            body: "Call for help.",
        });
    });

    it("asks before an active course gains a staff type (AC-7)", async () => {
        const user = await openEdit(1);
        const saves = recordSaves();
        await user.click(
            screen.getByRole("checkbox", { name: "Junior Carer" }),
        );
        await user.click(button("Save Changes"));
        const question = await dialog("Assign to more carers?");
        expect(
            question.getByText(
                "Carers of Junior Carer may be assigned this course and told now.",
            ),
        ).toBeVisible();
        await user.click(question.getByRole("button", { name: "Cancel" }));
        await gone("alertdialog");
        expect(saves).toEqual([]);
    });

    it("lets the admin choose when someone changed the content (AC-10)", async () => {
        const user = await openEdit(1);
        const saves = recordSaves();
        courseNow(1).description = "Their words.";
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save Changes"));
        const clash = within(await screen.findByRole("alertdialog"));
        expect(
            clash.getByRole("button", { name: /Save anyway/i }),
        ).toBeVisible();
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(box("Course Description")).toHaveValue("Their words."),
        );
        expect(saves).toEqual([]);
    });

    it("offers only reload when a draft was published meanwhile (AC-8, AC-10)", async () => {
        const user = await openEdit(DRAFT);
        const saves = recordSaves();
        courseNow(DRAFT).status = "ACTIVE";
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save as Draft"));
        const clash = within(await screen.findByRole("alertdialog"));
        expect(
            clash.queryByRole("button", { name: /Save anyway/i }),
        ).toBeNull();
        await user.click(clash.getByRole("button", { name: "Reload" }));
        expect(await findButton("Save Changes")).toBeVisible();
        expect(screen.queryByRole("button", { name: /Draft/ })).toBeNull();
        expect(saves).toEqual([]);
    });

    it("goes back to the course's page once it is archived (AC-9)", async () => {
        await renderPatients(<EditCourseScreen courseId={mockCourseId(5)} />);
        await waitFor(() =>
            expect(router.replace).toHaveBeenCalledWith(
                `/training/courses/${mockCourseId(5)}`,
            ),
        );
    });

    it("reads a saved draft with no validity as does not expire (AC-6, AC-7)", async () => {
        courseNow(DRAFT).validityMonths = null;
        const user = await openEdit(DRAFT);
        expect(screen.getByText("Does not expire")).toBeVisible();
        await user.click(button("Publish Course"));
        const question = await dialog("Publish course?");
        expect(
            question.getByText(/Certificate: Does not expire\./),
        ).toBeVisible();
    });

    it("recognises its own lost save instead of asking (AC-11)", async () => {
        const user = await openEdit(DRAFT);
        loseAnswer("put", "/courses/:id");
        const saves = recordSaves();
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        courseNow(DRAFT).name = "Mine";
        await user.click(await findButton("Save as Draft"));
        await waitFor(() => expect(router.push).toHaveBeenCalled());
        expect(saves).toHaveLength(1);
    });
});

describe("Questions", () => {
    it("refuses an empty, repeated or unchosen answer (AC-4)", async () => {
        const user = await openNew();
        await user.click(button("Add assessment questions"));
        const sheet = await dialog("Assessment Questions");
        const add = () =>
            user.click(sheet.getByRole("button", { name: "Add Question" }));
        await add();
        expect(
            await sheet.findByText(
                "Fill in every answer option, or remove the empty ones",
            ),
        ).toBeVisible();
        expect(sheet.getByText("Select the correct answer")).toBeVisible();
        for (const letter of ["A", "B", "C", "D"])
            await fill(user, `Option ${letter}`, "Same");
        await add();
        expect(
            await sheet.findByText("Each answer option must be different"),
        ).toBeVisible();
    });
});

describe("Accessibility", () => {
    it("finds no problems with errors showing, or in a sheet", async () => {
        const user = await openEdit(1);
        await user.clear(box("Course Name"));
        await user.click(button("Save Changes"));
        await screen.findByText("Enter the course name");
        expect(await a11yProblems()).toEqual([]);
        await user.click(button("Add material"));
        await dialog("Add material");
        expect(await a11yProblems()).toEqual([]);
    });
});

describe("Materials (AC-3)", () => {
    it("explains a missing title, text and impossible minutes", async () => {
        const user = await openNew();
        await user.click(button("Add material"));
        const sheet = await dialog("Add material");
        await user.click(sheet.getByRole("radio", { name: "Reading" }));
        await fill(user, "Minutes (optional)", "0");
        await user.click(sheet.getByRole("button", { name: "Add Material" }));
        for (const text of [
            "Enter a title",
            "Enter the reading text",
            "Enter a whole number from 1",
        ])
            expect(await sheet.findByText(text)).toBeVisible();
    });

    it("sends the minutes as a number, without outer spaces elsewhere", async () => {
        const user = await openNew();
        const bodies = recordBodies<CourseInput>();
        await fill(user, "Course Name", "  Oral Care ");
        await user.click(button("Add material"));
        const sheet = await dialog("Add material");
        await fill(user, "Title", " Intro ");
        await fill(user, "Video link", " https://v.example.com/1 ");
        await fill(user, "Minutes (optional)", "15");
        await user.click(sheet.getByRole("button", { name: "Add Material" }));
        await gone("dialog");
        expect(screen.getByText("Video • 15 minutes")).toBeVisible();
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({
            name: "Oral Care",
            materials: [
                {
                    title: "Intro",
                    type: "VIDEO",
                    videoUrl: "https://v.example.com/1",
                    minutes: 15,
                },
            ],
        });
    });

    it("removes one and moves focus to Add material", async () => {
        const [, reading] = courseNow(DRAFT).materials;
        const user = await openEdit(DRAFT);
        const bodies = recordBodies<CourseInput>();
        await user.click(button("Remove Basic Life Support video"));
        expect(button("Add material")).toHaveFocus();
        // One left, so it cannot move either way.
        for (const way of ["up", "down"])
            expect(
                button(`Move Basic Life Support guide ${way}`),
            ).toHaveAttribute("aria-disabled", "true");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].materials!.map(({ id }) => id)).toEqual([reading.id]);
    });

    it("blocks an old http link only once that material is edited (AC-8)", async () => {
        courseNow(1).materials[0].videoUrl = "http://old.example.com";
        const user = await openEdit(1);
        await user.click(button("Edit Manual Handling video"));
        const sheet = await dialog("Edit material");
        await user.click(sheet.getByRole("button", { name: "Save Material" }));
        expect(
            await sheet.findByText("Enter a link that starts with https://"),
        ).toBeVisible();
    });
});

describe("Editing questions (AC-4)", () => {
    const openQuestions = async (user: UserEvent) => {
        await user.click(button("View assessment questions"));
        return dialog("Assessment Questions");
    };

    it("keeps the id, and the right answer when one before it goes", async () => {
        const { id, options } = courseNow(DRAFT).questions[0];
        const user = await openEdit(DRAFT);
        const bodies = recordBodies<CourseInput>();
        const sheet = await openQuestions(user);
        await user.click(
            sheet.getByRole("button", { name: "Edit question 1" }),
        );
        await user.click(
            sheet.getByRole("button", { name: "Remove option A" }),
        );
        await user.click(sheet.getByRole("button", { name: "Save Question" }));
        await user.click(await sheet.findByRole("button", { name: "Done" }));
        await gone("dialog");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].questions![0]).toMatchObject({
            id,
            options: options.slice(1),
            correctIndex: 0,
        });
    });

    it("asks for the answer again when the right option is removed", async () => {
        const user = await openEdit(DRAFT);
        const sheet = await openQuestions(user);
        await user.click(
            sheet.getByRole("button", { name: "Edit question 1" }),
        );
        await user.click(
            sheet.getByRole("button", { name: "Remove option B" }),
        );
        await user.click(sheet.getByRole("button", { name: "Save Question" }));
        expect(
            await sheet.findByText("Select the correct answer"),
        ).toBeVisible();
    });

    it("keeps two options at least, and four at most", async () => {
        const user = await openNew();
        await user.click(button("Add assessment questions"));
        const sheet = await dialog("Assessment Questions");
        const add = () => sheet.queryByRole("button", { name: "Add option" });
        expect(add()).toBeNull();
        for (const letter of ["D", "C"])
            await user.click(
                sheet.getByRole("button", { name: `Remove option ${letter}` }),
            );
        const last = sheet.getByRole("button", { name: "Remove option B" });
        expect(last).toHaveAttribute("aria-disabled", "true");
        await user.click(last);
        expect(sheet.getAllByRole("textbox", { name: /^Option/ })).toHaveLength(
            2,
        );
        expect(add()).toBeVisible();
    });

    it("blocks a saved fifth option only once that question is edited (AC-8)", async () => {
        courseNow(1).questions[0].options.push("A fifth option");
        const user = await openEdit(1);
        const sheet = await openQuestions(user);
        await user.click(
            sheet.getByRole("button", { name: "Edit question 1" }),
        );
        await user.click(sheet.getByRole("button", { name: "Save Question" }));
        expect(
            await sheet.findByText("Use at most four answer options"),
        ).toBeVisible();
    });

    it("deletes one and numbers the rest again", async () => {
        const second = courseNow(DRAFT).questions[1].prompt;
        const user = await openEdit(DRAFT);
        const sheet = await openQuestions(user);
        await user.click(
            sheet.getByRole("button", { name: "Delete question 1" }),
        );
        expect(
            sheet.getAllByRole("button", { name: /^Delete question/ }),
        ).toHaveLength(3);
        expect(sheet.getByText("Question 1").parentElement).toHaveTextContent(
            second,
        );
        expect(sheet.getByRole("heading", { name: "Questions" })).toHaveFocus();
    });
});

describe("Validity (AC-6)", () => {
    const choices = async (user: UserEvent) => {
        await user.click(screen.getByLabelText("Recertification Validity"));
        return (await screen.findAllByRole("option")).map(
            option => option.textContent,
        );
    };

    it("offers four lengths and no expiry on a new course, none chosen", async () => {
        const user = await openNew();
        expect(
            screen.getByText("Enter recertification validity"),
        ).toBeVisible();
        expect(await choices(user)).toEqual([
            "6 months",
            "12 months",
            "24 months",
            "36 months",
            "Does not expire",
        ]);
    });

    it("adds a saved length of its own, in order", async () => {
        courseNow(DRAFT).validityMonths = 18;
        const user = await openEdit(DRAFT);
        expect(await choices(user)).toEqual([
            "6 months",
            "12 months",
            "18 months",
            "24 months",
            "36 months",
            "Does not expire",
        ]);
    });

    it("sends no months for a course that does not expire", async () => {
        const user = await openEdit(DRAFT);
        const bodies = recordBodies<CourseInput>();
        await choose(user, "Recertification Validity", "Does not expire");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).not.toHaveProperty("validityMonths");
    });
});

describe("Publishing and saving", () => {
    it("sends nothing and keeps the form when the publish is cancelled (AC-7)", async () => {
        const user = await openEdit(DRAFT);
        const saves = recordSaves();
        await fill(user, "Course Name", "Mine");
        await user.click(button("Publish Course"));
        await answer(user, "Publish course?", "Cancel");
        await gone("alertdialog");
        expect(saves).toEqual([]);
        expect(box("Course Name")).toHaveValue("Mine");
    });

    it("publishes an edited draft with one request (AC-7)", async () => {
        const user = await openEdit(DRAFT);
        const saves = recordSaves();
        await user.click(button("Publish Course"));
        await answer(user, "Publish course?", "Publish");
        await waitFor(() => expect(router.push).toHaveBeenCalled());
        expect(saves).toEqual([`PUT /courses/${mockCourseId(DRAFT)}`]);
        expect(courseNow(DRAFT).status).toBe("ACTIVE");
    });

    it("holds an active course to the publish checks, with no draft button (AC-8)", async () => {
        const user = await openEdit(1);
        const saves = recordSaves();
        await user.clear(box("Course Description"));
        await user.click(button("Save Changes"));
        expect(
            await screen.findByText("Enter a course description"),
        ).toBeVisible();
        expect(screen.queryByRole("button", { name: /Draft/ })).toBeNull();
        expect(saves).toEqual([]);
    });

    it("keeps the form when the staff types fail, and loads them again (AC-17)", async () => {
        const { http, HttpResponse } = await import("msw");
        server.use(
            http.get(
                "*/options/staff-types",
                () => HttpResponse.json({ error: "OOPS" }, { status: 500 }),
                { once: true },
            ),
        );
        const user = await renderPatients(<CourseFormScreen />);
        expect(
            await screen.findByText("We could not load the staff types"),
        ).toBeVisible();
        await fill(user, "Course Name", "Oral Care");
        await user.click(button("Try again"));
        expect(
            await screen.findByRole("checkbox", { name: "Junior Carer" }),
        ).toBeVisible();
        expect(box("Course Name")).toHaveValue("Oral Care");
    });
});

describe("Someone else's change (AC-10)", () => {
    it("replaces it only when the admin saves anyway", async () => {
        const user = await openEdit(1);
        const bodies = recordBodies<CourseInput>();
        courseNow(1).description = "Their words.";
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save Changes"));
        await user.click(await findButton("Save anyway"));
        await waitFor(() => expect(router.push).toHaveBeenCalled());
        expect(bodies).toHaveLength(1);
        expect(courseNow(1).name).toBe("Mine");
        expect(courseNow(1).description).not.toBe("Their words.");
    });

    it("asks again when saving anyway puts back a staff type they removed (AC-7)", async () => {
        const user = await openEdit(1);
        const saves = recordSaves();
        courseNow(1).staffTypes = courseNow(1).staffTypes.slice(0, 1);
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save Changes"));
        await user.click(await findButton("Save anyway"));
        const question = await dialog("Assign to more carers?");
        expect(
            question.getByText(/^Carers of Registered Nurse may be assigned/),
        ).toBeVisible();
        expect(saves).toEqual([]);
        await user.click(
            question.getByRole("button", { name: "Save changes" }),
        );
        await waitFor(() => expect(saves).toHaveLength(1));
    });

    it("sends nothing when the check before the save fails", async () => {
        const user = await openEdit(1);
        const saves = recordSaves();
        failWith("get", "/courses/:id", 500);
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(notify.error.mock.calls[0]?.[0]).toBe("Nothing was saved"),
        );
        expect(saves).toEqual([]);
        expect(box("Course Name")).toHaveValue("Mine");
    });
});

describe("Lost answers (AC-11)", () => {
    /** A draft whose create was answered with a 503. */
    async function loseCreate() {
        failWith("post", "/courses", 503);
        const user = await openNew();
        const saves = recordSaves();
        await fill(user, "Course Name", "Oral Care");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        return { user, saves };
    }
    const savedAfterAll = () =>
        training().courses.unshift({
            ...courseNow(DRAFT),
            id: mockCourseId(99),
            name: "Oral Care",
        });

    it("sends again when the search finds no such course", async () => {
        const { user, saves } = await loseCreate();
        await user.click(await findButton("Save as Draft"));
        await waitFor(() => expect(saves).toHaveLength(2));
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("makes another only when the admin says so", async () => {
        const { user, saves } = await loseCreate();
        savedAfterAll();
        await user.click(await findButton("Save as Draft"));
        await user.click(await findButton("Create another"));
        await waitFor(() => expect(saves).toHaveLength(2));
    });

    it("goes back to the form on Escape, opening and sending nothing", async () => {
        const { user, saves } = await loseCreate();
        savedAfterAll();
        await user.click(await findButton("Save as Draft"));
        await findButton("Create another");
        await user.keyboard("{Escape}");
        await gone("alertdialog");
        expect(saves).toHaveLength(1);
        expect(router.push).not.toHaveBeenCalled();
        expect(box("Course Name")).toHaveValue("Oral Care");
    });

    it("still looks for the name it sent, after the admin changes it", async () => {
        const { user, saves } = await loseCreate();
        savedAfterAll();
        await fill(user, "Course Name", "Mouth Care");
        await user.click(await findButton("Save as Draft"));
        expect(await findButton("Create another")).toBeVisible();
        expect(saves).toHaveLength(1);
    });

    it("counts a 500 on an edit as lost, and sends it once", async () => {
        failWith("put", "/courses/:id", 500);
        const user = await openEdit(1);
        const saves = recordSaves();
        await fill(user, "Course Name", "Mine");
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(notify.error.mock.calls[0]?.[0]).toBe(
                "We could not confirm this was saved.",
            ),
        );
        expect(saves).toHaveLength(1);
        expect(box("Course Name")).toHaveValue("Mine");
        expect(router.push).not.toHaveBeenCalled();
    });
});

describe("Form accessibility", () => {
    it("links the materials and questions errors to their groups", async () => {
        const user = await openNew();
        await user.click(button("Create Course"));
        await screen.findByText("Add at least one video or reading");
        expect(
            screen.getByRole("group", { name: "Course materials" }),
        ).toHaveAccessibleDescription("Add at least one video or reading");
        expect(
            screen.getByRole("group", { name: "Assessment questions" }),
        ).toHaveAccessibleDescription("Add at least one question");
    });

    it("gives focus back to Add material when its sheet closes", async () => {
        const user = await openNew();
        await user.click(button("Add material"));
        await dialog("Add material");
        await user.keyboard("{Escape}");
        await gone("dialog");
        await waitFor(() => expect(button("Add material")).toHaveFocus());
    });
});
