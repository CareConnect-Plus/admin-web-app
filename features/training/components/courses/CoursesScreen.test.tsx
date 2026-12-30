import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    COURSES_STUB,
    readCoursesStub,
    setCoursesStub,
} from "@/features/training/stubs/courses";
import {
    a11yProblems,
    READ_ONLY,
    renderAs,
} from "@/features/training/components/training.test-utils";
import { notify } from "@/lib/notify";

import { CourseDetailScreen } from "./CourseDetailScreen";
import { CoursesScreen } from "./CoursesScreen";

// covers: spec 0030 AC-2, AC-6, AC-9, AC-10, AC-11, Figma 4458:38904, 4458:39009, 4458:38630 and 4458:38767

const warning = vi.spyOn(notify, "warning");
const rows = () => within(screen.getByRole("table")).getAllByRole("link");
const names = () =>
    rows().map(row => row.getAttribute("aria-label") ?? row.textContent);
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
    setCoursesStub(COURSES_STUB);
    warning.mockClear();
});

describe("LMS courses", () => {
    it("shows the three figures and five courses to a page", async () => {
        const user = renderAs(<CoursesScreen />);
        expect(screen.getByText("8 courses")).toBeVisible();
        expect(rows()).toHaveLength(5);
        expect(screen.getByText("Page 1 of 2")).toBeVisible();

        await user.click(button("Next"));
        await waitFor(() => expect(rows()).toHaveLength(3));
    });

    it("keeps only the chosen status", async () => {
        const user = renderAs(<CoursesScreen />);
        await user.click(screen.getByRole("tab", { name: "Draft" }));
        await waitFor(() => expect(names()).toHaveLength(1));
        expect(names()[0]).toContain("Basic Life Support");
    });

    it("shows the empty state, and no create link without write access", () => {
        setCoursesStub([]);
        renderAs(<CoursesScreen />, READ_ONLY);
        expect(screen.getByText("No LMS course yet")).toBeVisible();
        expect(screen.getByText("0 courses")).toBeVisible();
        expect(
            screen.queryByRole("link", { name: /Create course/i }),
        ).not.toBeInTheDocument();
    });
});

describe("Course detail", () => {
    it("shows the course and its questions without a way to change them", async () => {
        const user = renderAs(
            <CourseDetailScreen courseId="manual-handling" />,
        );
        expect(screen.getByText("Video • 12 minutes • 145 MB")).toBeVisible();
        expect(screen.getByText("PDF • 2.4 MB")).toBeVisible();
        expect(screen.getByLabelText("Assessment Pass Mark (%)")).toHaveValue(
            "85",
        );

        await user.click(button("View assessment"));
        const sheet = await screen.findByRole("dialog");
        expect(within(sheet).getByText("Question 10")).toBeInTheDocument();
        expect(
            within(sheet).queryByRole("button", { name: /Edit|Delete/ }),
        ).not.toBeInTheDocument();
    });

    it("archives, then restores, and logs both", async () => {
        const user = renderAs(
            <CourseDetailScreen courseId="manual-handling" />,
        );
        for (const [action, done] of [
            ["Archive", "Course archived"],
            ["Restore", "Course restored"],
        ]) {
            await user.click(button(action));
            const dialog = await screen.findByRole("alertdialog");
            await user.click(
                within(dialog).getByRole("button", { name: action }),
            );
            await waitFor(() =>
                expect(readCoursesStub()[0].audit[0].title).toBe(done),
            );
            await waitFor(() =>
                expect(screen.queryByRole("alertdialog")).toBeNull(),
            );
        }
        expect(readCoursesStub()[0].status).toBe("ACTIVE");
    });

    it("says what an unfinished draft needs instead of publishing it", async () => {
        setCoursesStub(
            COURSES_STUB.map(c =>
                c.status === "DRAFT" ? { ...c, document: null } : c,
            ),
        );
        const user = renderAs(
            <CourseDetailScreen courseId="basic-life-support" />,
        );
        await user.click(button("Publish"));
        expect(warning).toHaveBeenCalledWith(
            "Finish this course first",
            "It still needs the document.",
        );
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    it("hides every action without write access", () => {
        renderAs(<CourseDetailScreen courseId="manual-handling" />, READ_ONLY);
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
    });

    it("shows the not found page for an unknown course", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderAs(<CourseDetailScreen courseId="nope" />)).toThrow(
            /NEXT_HTTP_ERROR_FALLBACK;404/,
        );
    });
});

describe("Course filters", () => {
    const openFilters = (user: ReturnType<typeof renderAs>) =>
        user.click(screen.getByRole("button", { name: /Filters/ }));

    it("combines content and staff type, and resets", async () => {
        const user = renderAs(<CoursesScreen />);
        await openFilters(user);
        await user.click(
            await screen.findByRole("checkbox", { name: "Document" }),
        );
        await user.click(
            screen.getByRole("checkbox", { name: "Junior Carer" }),
        );
        await user.click(button("Apply"));

        // Has a document, and juniors take it.
        await waitFor(() => expect(rows()).toHaveLength(3));
        expect(names().join()).toMatch(
            /Fire Safety.*End of Life & Palliative Care.*Food Hygiene/,
        );

        await openFilters(user);
        await user.click(await screen.findByRole("button", { name: "Reset" }));
        await waitFor(() => expect(rows()).toHaveLength(5));
    });

    it("offers a way back when nothing matches", async () => {
        const user = renderAs(<CoursesScreen />);
        await user.click(screen.getByRole("tab", { name: "Draft" }));
        await openFilters(user);
        await user.click(
            await screen.findByRole("checkbox", { name: "Video" }),
        );
        await user.click(button("Apply"));
        await user.click(await screen.findByRole("button", { name: /clear/i }));
        await waitFor(() => expect(rows()).toHaveLength(5));
    });
});

describe("Publishing a draft", () => {
    it("asks first, then makes a complete draft active and logs who did it", async () => {
        const read = () =>
            readCoursesStub().find(c => c.id === "basic-life-support")!;
        const user = renderAs(
            <CourseDetailScreen courseId="basic-life-support" />,
        );

        await user.click(button("Publish"));
        const dialog = await screen.findByRole("alertdialog");
        expect(read().status).toBe("DRAFT");
        await user.click(
            within(dialog).getByRole("button", { name: "Publish" }),
        );

        await waitFor(() => expect(read().status).toBe("ACTIVE"));
        expect(read().audit[0]).toMatchObject({
            title: "Course published",
            by: "Stub Tenant Admin",
        });
        expect(warning).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(button("Archive")).toBeVisible();
    });

    it("leaves the draft alone when cancelled", async () => {
        const user = renderAs(
            <CourseDetailScreen courseId="basic-life-support" />,
        );
        await user.click(button("Publish"));
        const dialog = await screen.findByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel" }),
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(readCoursesStub()).toEqual(COURSES_STUB);
    });
});

describe("Accessibility", () => {
    it("finds no problems on the list or a course", async () => {
        renderAs(<CoursesScreen />);
        expect(await a11yProblems()).toEqual([]);
        cleanup();
        renderAs(<CourseDetailScreen courseId="manual-handling" />);
        expect(await a11yProblems()).toEqual([]);
    });
});
