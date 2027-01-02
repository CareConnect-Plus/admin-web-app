"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { TextField } from "@/components/form/text-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { Loaded } from "@/components/patterns/states";
import { clinicalApi } from "@/features/clinical/api/clinicalApi";
import {
    askAgain,
    clinicalMutations,
    clinicalQueries,
} from "@/features/clinical/api/clinicalQueries";
import { when } from "@/features/clinical/components/ClinicalBits";
import { useThresholdsController } from "@/features/clinical/hooks/useThresholdsController";
import { checkClash, sendOnce } from "@/features/clinical/lib/saving";
import type {
    ClinicalThresholds,
    ThresholdInput,
} from "@/features/clinical/types";
import {
    DIALOG_FIELD,
    DialogForm,
    FormDialog,
    NO_CHANGES,
} from "@/features/patients/components/FormDialog";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";

/**
 * Threshold settings (spec 0011 AC-16, not drawn in the Figma). Saving counts
 * as the clinical sign off, so the first save may keep the values as they are.
 */
export function ThresholdsDialog({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Threshold settings"
            description="These apply to every patient. Saving them counts as the clinical sign off."
        >
            <ThresholdFields onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function ThresholdFields({ onDone }: { onDone: () => void }) {
    const query = useQuery(clinicalQueries.thresholds());
    return (
        // Only newly read values: an old copy would look like a clash.
        <Loaded
            query={query}
            label="the thresholds"
            waiting={query.isFetching && !query.isFetchedAfterMount}
        >
            {now => <ThresholdForm now={now} onDone={onDone} />}
        </Loaded>
    );
}

const same = (a: ThresholdInput, b: ThresholdInput) =>
    a.breachScore === b.breachScore && a.dataGapHours === b.dataGapHours;

function ThresholdForm({
    now,
    onDone,
}: {
    now: ClinicalThresholds;
    onDone: () => void;
}) {
    const queryClient = useQueryClient();
    const clash = useClash();
    const saving = useMutation(clinicalMutations.saveThresholds(queryClient));
    const [opened, setOpened] = React.useState(now);

    const save = async (input: ThresholdInput) => {
        const latest = await checkClash({
            read: () => clinicalApi.thresholds(),
            found: fresh => (same(fresh, opened) ? "none" : "ask"),
            ask: clash.ask,
            reload: fresh => {
                queryClient.setQueryData(
                    clinicalQueries.thresholds().queryKey,
                    fresh,
                );
                setOpened(fresh);
            },
        });
        if (!latest) return "kept";
        const result = await sendOnce(
            () => saving.mutateAsync(input),
            () => askAgain(queryClient, "ews"),
        );
        if (result === "saved") {
            notify.success(
                "Thresholds saved",
                `A score of ${input.breachScore} or more is a breach, and ${input.dataGapHours} hours without a reading is a data gap.`,
            );
            onDone();
        }
        return result;
    };
    const { formik, changed } = useThresholdsController({
        opened,
        onSave: save,
    });
    // Follow newer values until something is typed.
    if (!formik.dirty && !formik.isSubmitting && !same(opened, now))
        setOpened(now);

    return (
        <>
            <DialogForm
                formik={formik}
                submitLabel="Save thresholds"
                blocked={changed || !now.signedOff ? null : NO_CHANGES}
            >
                <TextField
                    label="Breach score"
                    hint="A score this high, or higher, is a breach."
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    className={DIALOG_FIELD}
                    field={formik.getFieldProps("breachScore")}
                    meta={formik.getFieldMeta("breachScore")}
                />
                <TextField
                    label="Data gap (hours)"
                    hint="Hours without a reading before it is a data gap."
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    className={DIALOG_FIELD}
                    field={formik.getFieldProps("dataGapHours")}
                    meta={formik.getFieldMeta("dataGapHours")}
                />
                <p className="text-subtle-foreground text-sm">
                    {now.updatedBy || now.updatedAt
                        ? `Last saved by ${now.updatedBy ?? "someone not recorded"}, ${when(now.updatedAt)}.`
                        : "Not saved yet."}
                </p>
                <p className="text-subtle-foreground text-sm">
                    The mobile app’s Red Zone alerts keep their own rule.
                </p>
            </DialogForm>
            <ClashDialog {...clash.dialog} />
        </>
    );
}
