"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DateField } from "@/components/form/date-field";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import {
    askAgain,
    clinicalMutations,
} from "@/features/clinical/api/clinicalQueries";
import { REVIEW_CYCLE } from "@/features/clinical/components/clinicalStatus";
import {
    todayInLagos,
    useScheduleReviewController,
} from "@/features/clinical/hooks/useReviewControllers";
import { sendOnce, type SaveResult } from "@/features/clinical/lib/saving";
import { SCHEDULE_NOTES_MAX } from "@/features/clinical/rules";
import type { ReviewInput } from "@/features/clinical/types";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { optionsOf } from "@/features/patients/patientLabels";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import type { PickerOption } from "@/features/pickers/types";
import { toApiClientError, ApiClientError } from "@/lib/api/errors";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";

/** "Amina Okafor · PC-000128", so two patients with one name stay apart. */
export const patientOptions = (patients: readonly PickerOption[] = []) =>
    patients.map(({ id, name, detail }) => ({
        value: id,
        label: [name, detail].filter(Boolean).join(" · "),
    }));

/** Schedule Review (spec 0011 AC-18): a patient, a cycle and the first due date. */
export function ScheduleReviewDialog({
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
            title="Schedule Review"
            description="Assign a review cycle and due date to a patient."
            className="max-h-[90dvh] overflow-y-auto sm:max-w-[614px]"
        >
            <ScheduleForm onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function ScheduleForm({ onDone }: { onDone: () => void }) {
    const queryClient = useQueryClient();
    const patients = useQuery(pickersQueries.options("patients"));
    const scheduling = useMutation(
        clinicalMutations.scheduleReview(queryClient),
    );

    const save = async (input: ReviewInput): Promise<SaveResult> => {
        const result = await sendOnce(
            async () => {
                try {
                    await scheduling.mutateAsync(input);
                } catch (thrown) {
                    throw explain(thrown, input);
                }
            },
            () => askAgain(queryClient, "reviews"),
        );
        if (result === "saved") {
            notify.success(
                "Review scheduled",
                `The ${REVIEW_CYCLE[input.cycle].toLowerCase()} review is due ${formatDate(input.dueOn)}.`,
            );
            onDone();
        }
        return result;
    };
    const { formik, dueOn } = useScheduleReviewController({ onSave: save });

    return (
        <DialogForm
            formik={formik}
            submitLabel="Schedule Review"
            blocked={null}
        >
            <SelectField
                label="Patient"
                placeholder={
                    patients.isPending ? "Loading patients…" : "Select patient"
                }
                hint={
                    patients.isError
                        ? "We could not load the patients. Close this and try again."
                        : undefined
                }
                required
                options={patientOptions(patients.data)}
                field={formik.getFieldProps("patientId")}
                meta={formik.getFieldMeta("patientId")}
                helpers={formik.getFieldHelpers("patientId")}
            />
            <RadioGroupField
                label="Review Cycle"
                required
                columns={2}
                options={optionsOf(REVIEW_CYCLE)}
                field={formik.getFieldProps("cycle")}
                meta={formik.getFieldMeta("cycle")}
                helpers={formik.getFieldHelpers("cycle")}
            />
            <DateField
                label="Due Date"
                hint="Starts at one cycle from today. You can pick another date."
                required
                minDate={todayInLagos()}
                field={{ ...formik.getFieldProps("dueOn"), value: dueOn }}
                meta={formik.getFieldMeta("dueOn")}
                helpers={formik.getFieldHelpers("dueOn")}
            />
            <TextField
                label="Overdue Alert Threshold"
                placeholder="Enter overdue alert threshold"
                inputMode="numeric"
                suffix="days past due date"
                required
                field={formik.getFieldProps("overdueDays")}
                meta={formik.getFieldMeta("overdueDays")}
            />
            <TextareaField
                label="Notes (Optional)"
                placeholder="Add any relevant note…"
                maxLength={SCHEDULE_NOTES_MAX}
                field={formik.getFieldProps("notes")}
                meta={formik.getFieldMeta("notes")}
            />
        </DialogForm>
    );
}

/** Says which cycle is taken, in place of the server's own words. */
function explain(thrown: unknown, { cycle }: ReviewInput) {
    const error = toApiClientError(thrown);
    if (error.code !== "ALREADY_SCHEDULED") return error;
    return new ApiClientError({
        status: error.status,
        code: error.code,
        message: `This patient already has an open ${REVIEW_CYCLE[cycle].toLowerCase()} review. Complete it first, or choose another cycle.`,
    });
}
