"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { templatesApi } from "@/features/notification-templates/api/templatesApi";
import {
    refreshTemplates,
    templatesKeys,
    templatesMutations,
} from "@/features/notification-templates/api/templatesQueries";
import { changeQuestion } from "@/features/notification-templates/inUse";
import type {
    NotificationTemplate,
    TemplateInput,
} from "@/features/notification-templates/types";
import { readFresh, useClash } from "@/hooks/useClash";
import { useQuestion } from "@/hooks/useQuestion";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

/** Whether everything the form edits is the same. An empty text may be null. */
const sameWording = (
    a: NotificationTemplate,
    b: NotificationTemplate | TemplateInput,
) =>
    a.type === b.type &&
    a.name === b.name &&
    (a.subject ?? "") === (b.subject ?? "") &&
    (a.body ?? "") === (b.body ?? "");

/**
 * Creating and editing a template (spec 0026). Both read the templates again
 * first and ask when the save changes which emails go out. Neither is sent
 * twice after a lost answer. Render `ClashDialog` with `clashDialog`, and
 * `QuestionDialog` with `questionDialog`.
 */
export function useSaveTemplate() {
    const queryClient = useQueryClient();
    const clash = useClash();
    const question = useQuestion();
    // A new template got no answer, so it may be there already.
    const [createLost, setCreateLost] = React.useState(false);
    const saving = useMutation(templatesMutations.save(queryClient));
    const recheck = () => void refreshTemplates(queryClient);

    /**
     * `opened` is the template as the form started from it, null for a new one.
     * `onReload` starts the form again from the newest version.
     */
    const save = async (
        opened: NotificationTemplate | null,
        input: TemplateInput,
        onReload: () => void,
    ): Promise<SaveResult> => {
        const saved = () =>
            notify.success(
                opened ? "Template updated" : "Template created",
                `${input.name} is ready to use.`,
            );
        const templates = await readFresh(
            templatesApi.list,
            undefined,
            "We could not check which templates are in use.",
        );
        if (!templates) return "kept";
        if (
            !opened &&
            createLost &&
            templates.some(template => sameWording(template, input))
        ) {
            await refreshTemplates(queryClient);
            saved();
            return "saved";
        }
        const change = changeQuestion(templates, opened, input);
        if (change && (await question.ask(change)) !== "confirm") return "kept";

        if (opened) {
            const newest = await checkClash({
                read: () => templatesApi.detail(opened.id),
                found: now =>
                    // Or an earlier save went through with its answer lost.
                    sameWording(now, input) || sameWording(now, opened)
                        ? "none"
                        : "ask",
                ask: clash.ask,
                reload: now => {
                    queryClient.setQueryData(templatesKeys.detail(now.id), now);
                    onReload();
                },
            });
            if (!newest) return "kept";
            if (sameWording(newest, input)) {
                await refreshTemplates(queryClient);
                saved();
                return "saved";
            }
        }
        const result = await sendOnce(
            () => saving.mutateAsync({ id: opened?.id ?? null, input }),
            () => {
                if (!opened) setCreateLost(true);
                recheck();
            },
        );
        if (result === "saved") saved();
        return result;
    };

    return {
        save,
        clashDialog: clash.dialog,
        questionDialog: question.dialog,
    };
}
