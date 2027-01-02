"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { isHttpsLink, type MaterialRow } from "@/features/training/lib/courses";
import type { MaterialType } from "@/features/training/types";

export const MATERIAL_TITLE_MAX = 100; // ASSUMED: the contract has no limit

export type MaterialValues = {
    title: string;
    type: MaterialType;
    videoUrl: string;
    /** No limit here: cutting a pasted document short would lose its end. */
    body: string;
    minutes: string;
};

const schema = Yup.object({
    title: Yup.string().trim().required("Enter a title"),
    videoUrl: Yup.string().when("type", {
        is: "VIDEO",
        then: link =>
            link.test(
                "https",
                "Enter a link that starts with https://",
                value => isHttpsLink(value?.trim()),
            ),
    }),
    body: Yup.string().when("type", {
        is: "TEXT",
        then: text => text.trim().required("Enter the reading text"),
    }),
    minutes: Yup.string().test(
        "whole",
        "Enter a whole number from 1",
        value => !value?.trim() || /^0*[1-9]\d*$/.test(value.trim()),
    ),
});

/**
 * Adds a video or a reading, or edits `material` when it is given. Changing its
 * kind keeps its id, and only what fits the new kind is kept.
 */
export function useMaterialController({
    material,
    onSave,
}: {
    material: MaterialRow | null;
    onSave: (material: MaterialRow) => void;
}) {
    return useFormik<MaterialValues>({
        initialValues: {
            title: material?.title ?? "",
            type: material?.type ?? "VIDEO",
            videoUrl: material?.videoUrl ?? "",
            body: material?.body ?? "",
            minutes: material?.minutes?.toString() ?? "",
        },
        validationSchema: schema,
        onSubmit: ({ title, type, videoUrl, body, minutes }) => {
            const next: MaterialRow = {
                ...material,
                key: material?.key ?? crypto.randomUUID(),
                title: title.trim(),
                type,
            };
            if (material && material.type !== type) {
                delete next.videoUrl;
                delete next.body;
            }
            if (type === "VIDEO") next.videoUrl = videoUrl.trim();
            else next.body = body.trim();
            if (minutes.trim()) next.minutes = Number(minutes);
            else delete next.minutes;
            onSave(next);
        },
    });
}
