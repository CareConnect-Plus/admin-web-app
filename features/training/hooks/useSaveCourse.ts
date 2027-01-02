"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { trainingApi } from "@/features/training/api/trainingApi";
import {
    askAgain,
    showCourse,
    trainingMutations,
} from "@/features/training/api/trainingQueries";
import { COURSES_PATH } from "@/features/training/components/TrainingBits";
import {
    holdsInput,
    listText,
    publishText,
    sameCourse,
} from "@/features/training/lib/courses";
import type {
    CourseDetail,
    CourseInput,
    CourseRow,
} from "@/features/training/types";
import { readFresh, useClash } from "@/hooks/useClash";
import { useQuestion } from "@/hooks/useQuestion";
import { ApiClientError, toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

/** A refusal of the content shows on the form, whatever status it came with. */
async function refusable(send: () => Promise<unknown>) {
    try {
        await send();
    } catch (thrown) {
        const { status, code, message } = toApiClientError(thrown);
        if (
            status === 409 ||
            code === "MATERIAL_REQUIRED" ||
            code === "QUESTION_REQUIRED"
        )
            throw new ApiClientError({ status: 422, code, message });
        throw thrown;
    }
}

const sameName = (a: string, b: string) =>
    a.trim().toLowerCase() === b.trim().toLowerCase();
const coursePath = (id: string) => `${COURSES_PATH}/${encodeURIComponent(id)}`;

/**
 * Creating and editing a course (spec 0030 AC-7, AC-8, AC-10, AC-11). Render
 * `ClashDialog` with `clashDialog` and `QuestionDialog` with `questionDialog`.
 */
export function useSaveCourse({
    opened,
    nameOf,
    onReload,
}: {
    /** The course as the form opened it, or null for a new one. */
    opened: CourseDetail | null;
    /** A staff type's name by its id. */
    nameOf: (staffTypeId: string) => string;
    /** Starts the form again from the newest course. */
    onReload: (now: CourseDetail) => void;
}) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const clash = useClash();
    const question = useQuestion();
    const creating = useMutation(trainingMutations.createCourse(queryClient));
    const updating = useMutation(
        trainingMutations.updateCourse(queryClient, opened?.id ?? ""),
    );
    /** The name of a create whose answer was lost. Leaving the page forgets it. */
    const lostName = React.useRef<string | null>(null);
    /** An edit whose answer was lost, so it may have been saved already. */
    const lostEdit = React.useRef(false);
    const recheck = () => askAgain(queryClient);

    const confirm = async (title: string, text: string, confirmLabel: string) =>
        (await question.ask({ title, text, confirmLabel })) === "confirm";

    const askToPublish = (input: CourseInput) =>
        confirm(
            "Publish course?",
            publishText(
                input.name,
                (input.staffTypeIds ?? []).map(nameOf),
                input.validityMonths,
            ),
            "Publish",
        );

    const askToAssign = (ids: readonly string[]) =>
        confirm(
            "Assign to more carers?",
            `Carers of ${listText(ids.map(nameOf))} may be assigned this course and told now.`,
            "Save changes",
        );

    /** True when a create may go on after an earlier one lost its answer. */
    const checkLostCreate = async () => {
        const name = lostName.current;
        if (name === null) return true;
        const page = await readFresh(
            () => trainingApi.courses({ search: name, page: 0, size: 100 }),
            undefined,
            "We could not check if your last try was saved.",
        );
        if (!page) return false;
        const [newest] = page.items
            .filter((course: CourseRow) => sameName(course.name, name))
            .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
        if (!newest) return true;
        const answer = await question.ask({
            title: "A course with this name already exists",
            text: "Your last try may have worked. Open it, or create another?",
            confirmLabel: "Create another",
            cancelLabel: "Open it",
        });
        if (answer === "cancel") router.push(coursePath(newest.id));
        return answer === "confirm";
    };

    const create = async (input: CourseInput): Promise<SaveResult> => {
        if (!(await checkLostCreate())) return "kept";
        if (input.publish && !(await askToPublish(input))) return "kept";
        return sendOnce(
            () => refusable(() => creating.mutateAsync(input)),
            recheck,
            {
                money: true,
                onLost: () => {
                    lostName.current = input.name;
                    notify.error(
                        "We could not confirm this course was saved.",
                        "Check the course list before trying again.",
                    );
                },
            },
        );
    };

    const update = async (
        course: CourseDetail,
        input: CourseInput,
    ): Promise<SaveResult> => {
        const active = course.status === "ACTIVE";
        const added = (from: CourseDetail) =>
            (input.staffTypeIds ?? []).filter(
                id => !from.staffTypes.some(type => type.id === id),
            );
        const asked = active ? added(course) : [];
        if (input.publish && !active && !(await askToPublish(input)))
            return "kept";
        if (asked.length > 0 && !(await askToAssign(asked))) return "kept";

        // Read last, so nothing waits between the check and the save.
        const savedBefore = (now: CourseDetail) =>
            lostEdit.current && holdsInput(now, input);
        const newest = await checkClash({
            read: () => trainingApi.course(course.id),
            found: now =>
                savedBefore(now) || sameCourse(now, course)
                    ? "none"
                    : now.status !== course.status
                      ? "reload"
                      : "ask",
            ask: clash.ask,
            reload: now => {
                void showCourse(queryClient, now);
                onReload(now);
            },
        });
        if (!newest) return "kept";
        if (savedBefore(newest)) {
            await showCourse(queryClient, newest);
            return "saved";
        }
        // Saving over a colleague can put back a staff type they removed.
        const more = active
            ? added(newest).filter(id => !asked.includes(id))
            : [];
        if (more.length > 0 && !(await askToAssign(more))) return "kept";

        return sendOnce(
            () => refusable(() => updating.mutateAsync(input)),
            () => {
                lostEdit.current = true;
                recheck();
            },
            { money: true },
        );
    };

    /** Saves, says so and leaves. Anything else keeps the form as it is. */
    const save = async (input: CourseInput): Promise<SaveResult> => {
        const result = opened
            ? await update(opened, input)
            : await create(input);
        if (result !== "saved") return result;
        if (!input.publish)
            notify.success(
                "Draft saved",
                `Finish ${input.name} whenever you are ready.`,
            );
        else if (opened?.status === "ACTIVE")
            notify.success("Course updated", `${input.name} is up to date.`);
        else
            notify.success(
                opened ? "Course published" : "Course created successfully",
                `${input.name} is now active for its staff types.`,
            );
        router.push(opened ? coursePath(opened.id) : COURSES_PATH);
        return result;
    };

    return {
        save,
        clashDialog: clash.dialog,
        questionDialog: question.dialog,
    };
}
