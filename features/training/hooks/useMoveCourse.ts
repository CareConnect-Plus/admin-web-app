"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { trainingApi } from "@/features/training/api/trainingApi";
import {
    askAgain,
    showCourse,
    trainingMutations,
} from "@/features/training/api/trainingQueries";
import { sameCourse } from "@/features/training/lib/courses";
import type { CourseDetail } from "@/features/training/types";
import { notify } from "@/lib/notify";
import { decide, decidedBy } from "@/lib/saving";

export type CourseMove = "publish" | "archive";

/**
 * Publishes a draft or archives an active course (spec 0030 AC-7, AC-9 to
 * AC-11). The course is read again first. Nothing is sent when its status has
 * moved, or when a draft is no longer what the question described.
 */
export function useMoveCourse(id: string) {
    const queryClient = useQueryClient();
    const moving = useMutation(trainingMutations.moveCourse(queryClient, id));

    /** `asked` is the course as it was when the question was shown. */
    return async (asked: CourseDetail, move: CourseMove) => {
        let newest = asked;
        let changed = false;
        const result = await decide({
            read: async () => (newest = await trainingApi.course(id)),
            takenBy: now =>
                now.status === asked.status
                    ? null
                    : decidedBy(null, now.history),
            title: who =>
                newest.status === "ARCHIVED"
                    ? `Already archived by ${who}`
                    : newest.status === "ACTIVE"
                      ? `Already published by ${who}`
                      : `Already changed by ${who}`,
            show: now => showCourse(queryClient, now),
            send: async () => {
                if (move === "publish" && !sameCourse(newest, asked)) {
                    changed = true;
                    return;
                }
                await moving.mutateAsync(move);
            },
            recheck: () => askAgain(queryClient),
            money: true,
        });
        if (changed) {
            await showCourse(queryClient, newest);
            notify.warning(
                `This course was changed by ${decidedBy(null, newest.history)}`,
                "Nothing was published. Check the newest version and try again.",
            );
        } else if (result === "saved") {
            if (move === "publish")
                notify.success(
                    "Course published",
                    `${asked.name} is now active.`,
                );
            else
                notify.success(
                    "Course archived",
                    `${asked.name} is no longer assigned to carers.`,
                );
        } else if (typeof result === "object") notify.error(result.refused);
    };
}
