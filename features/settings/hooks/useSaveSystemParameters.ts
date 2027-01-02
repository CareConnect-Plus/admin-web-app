"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { systemParametersApi } from "@/features/settings/api/systemParametersApi";
import {
    refreshSystemParameters,
    systemParametersKeys,
    systemParametersMutations,
} from "@/features/settings/api/systemParametersQueries";
import {
    sameParameters,
    saveQuestion,
} from "@/features/settings/lib/systemParameters";
import type {
    SystemParameters,
    SystemParametersInput,
    SystemParametersView,
} from "@/features/settings/types";
import { useClash } from "@/hooks/useClash";
import { useQuestion } from "@/hooks/useQuestion";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

/**
 * Saves the parameters (spec 0019). It reads them again, lists what will change,
 * and reads them once more after the admin confirms. `opened` is what the form
 * started from, so a refresh never changes what is being typed. Render
 * `ClashDialog` with `clashDialog`, and `QuestionDialog` with `questionDialog`.
 */
export function useSaveSystemParameters(current: SystemParameters) {
    const queryClient = useQueryClient();
    const clash = useClash();
    const question = useQuestion();
    const saving = useMutation(systemParametersMutations.save(queryClient));
    const [opened, setOpened] = React.useState(current);

    const save = async (input: SystemParametersInput): Promise<SaveResult> => {
        // The values the confirmed list was made from. Null until then.
        let confirmed: SystemParameters | null = null;
        let newest: SystemParametersView | null;
        for (;;) {
            const known: SystemParameters = confirmed ?? opened;
            newest = await checkClash({
                read: () => systemParametersApi.get(),
                found: ({ values }) =>
                    // Or an earlier save went through with its answer lost.
                    sameParameters(values, input) ||
                    sameParameters(values, known)
                        ? "none"
                        : "ask",
                ask: clash.ask,
                reload: now => {
                    queryClient.setQueryData(systemParametersKeys.view(), now);
                    setOpened(now.values);
                },
            });
            if (!newest) return "kept";
            const { values } = newest;
            if (sameParameters(values, input)) break;
            if (confirmed && sameParameters(values, confirmed)) break;
            const answer = await question.ask(saveQuestion(values, input));
            if (answer !== "confirm") return "kept";
            // Read once more, in case the list went out of date meanwhile.
            confirmed = values;
        }

        let result: SaveResult = "saved";
        if (sameParameters(newest.values, input)) {
            queryClient.setQueryData(systemParametersKeys.view(), newest);
            setOpened(newest.values);
        } else
            result = await sendOnce(
                async () => {
                    const saved = await saving.mutateAsync(input);
                    setOpened(saved.values);
                },
                () => void refreshSystemParameters(queryClient),
            );
        if (result === "saved")
            notify.success(
                "System parameters updated",
                "The new values take effect within 20 seconds.",
            );
        return result;
    };

    return {
        opened,
        setOpened,
        save,
        clashDialog: clash.dialog,
        questionDialog: question.dialog,
    };
}
