"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { DateField } from "@/components/form/date-field";
import { TextField } from "@/components/form/text-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    askAgain,
    financeMutations,
    showRecord,
} from "@/features/finance/api/financeQueries";
import { MaybeSaved, money } from "@/features/finance/components/FinanceKit";
import { usePayBandController } from "@/features/finance/hooks/usePayBandController";
import { useStaffTypeChoices } from "@/features/finance/hooks/useStaffTypeChoices";
import { refusedBy } from "@/features/finance/lib/act";
import { todayInLagos } from "@/features/finance/lib/days";
import { currentRate, samePayBand } from "@/features/finance/lib/payBands";
import { PAY_BAND_NAME_MAX } from "@/features/finance/rules";
import type { PayBandDetail, PayBandInput } from "@/features/finance/types";
import {
    DIALOG_FIELD,
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";
import { cn } from "@/lib/utils";

const REFUSALS = { NAME_IN_USE: "Another pay band already has this name." };

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

const WIDE = "max-h-[90dvh] overflow-y-auto sm:max-w-[614px]";
/** The boxes of this Figma window are 48px high. */
const FIELD = cn(
    DIALOG_FIELD,
    "**:data-[slot=input]:h-12 **:data-[slot=popover-trigger]:h-12",
);

/** Add Pay Band (spec 0010 AC-24). */
export function AddPayBandDialog({ open, onOpenChange }: DialogProps) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Add Pay Band"
            description="Set an hourly rate and choose the staff types this band applies to."
            className={WIDE}
        >
            <AddForm onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function AddForm({ onDone }: { onDone: () => void }) {
    const queryClient = useQueryClient();
    const adding = useMutation(financeMutations.createPayBand(queryClient));
    const [lost, setLost] = React.useState(false);
    const save = async (input: PayBandInput) => {
        setLost(false);
        const result = await sendOnce(
            () => refusedBy(REFUSALS, () => adding.mutateAsync(input)),
            () => askAgain(queryClient, "payBands"),
            { money: true, onLost: () => setLost(true) },
        );
        if (result === "saved") {
            notify.success(
                "Pay band added",
                `${input.name} pays ${money(input.hourlyRate)} per hour.`,
            );
            onDone();
        }
        return result;
    };
    return (
        <PayBandForm onSave={save}>
            {lost && (
                <MaybeSaved what="This pay band" href="/finance/pay-bands" />
            )}
        </PayBandForm>
    );
}

/** Edit Pay Band. Asks first when someone else changed it (AC-26). */
export function EditPayBandDialog({
    open,
    onOpenChange,
    band,
}: DialogProps & { band: PayBandDetail }) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Edit Pay Band"
            description="Update the pay band details, including the hourly rate and the staff types it applies to."
            className={WIDE}
        >
            <EditForm now={band} onDone={() => onOpenChange(false)} />
        </FormDialog>
    );
}

function EditForm({ now, onDone }: { now: PayBandDetail; onDone: () => void }) {
    const { id } = now.payBand;
    const queryClient = useQueryClient();
    const clash = useClash();
    const updating = useMutation(
        financeMutations.updatePayBand(queryClient, id),
    );
    // What the form opened with. A refresh never replaces what was typed.
    const [opened, setOpened] = React.useState({ detail: now, version: 0 });

    const save = async (input: PayBandInput): Promise<SaveResult> => {
        const newest = await checkClash({
            read: () => financeApi.payBand(id),
            found: latest =>
                latest.payBand.status === "ARCHIVED"
                    ? "reload"
                    : samePayBand(latest, opened.detail)
                      ? "none"
                      : "ask",
            ask: clash.ask,
            reload: latest => {
                void showRecord(queryClient, "payBands", id, latest);
                // An archived band has no form to go back to.
                if (latest.payBand.status === "ARCHIVED") onDone();
                else
                    setOpened(({ version }) => ({
                        detail: latest,
                        version: version + 1,
                    }));
            },
        });
        if (!newest) return "kept";
        // No start day means the admin left the rate alone, so the one in
        // force stays. The old one would start again from today.
        const sent = input.effectiveDate
            ? input
            : {
                  ...input,
                  hourlyRate: currentRate(newest) ?? input.hourlyRate,
              };
        const result = await sendOnce(
            () => refusedBy(REFUSALS, () => updating.mutateAsync(sent)),
            () => askAgain(queryClient, "payBands"),
            { money: true },
        );
        if (result === "saved") {
            notify.success("Pay band updated", `${input.name} is saved.`);
            onDone();
        }
        return result;
    };
    return (
        <>
            <PayBandForm
                key={opened.version}
                opened={opened.detail}
                onSave={save}
            />
            <ClashDialog {...clash.dialog} />
        </>
    );
}

function PayBandForm({
    opened,
    onSave,
    children,
}: {
    opened?: PayBandDetail;
    onSave: (input: PayBandInput) => Promise<SaveResult>;
    children?: React.ReactNode;
}) {
    const { formik, newRate } = usePayBandController({ opened, onSave });
    const staffTypes = useStaffTypeChoices(opened?.payBand.staffTypes);
    return (
        <DialogForm formik={formik} submitLabel="Save Pay Band" blocked={null}>
            <div className="flex flex-col gap-6">
                {children}
                <TextField
                    label="Pay Band Name"
                    placeholder="Enter pay band name"
                    required
                    className={FIELD}
                    maxLength={PAY_BAND_NAME_MAX}
                    field={formik.getFieldProps("name")}
                    meta={formik.getFieldMeta("name")}
                />
                <TextField
                    label="Hourly Rate (NGN)"
                    placeholder="Enter hourly rate"
                    inputMode="decimal"
                    required
                    className={FIELD}
                    field={formik.getFieldProps("hourlyRate")}
                    meta={formik.getFieldMeta("hourlyRate")}
                />
                {newRate && (
                    <DateField
                        label="Rate Starts On"
                        hint="The new rate applies to visits that finish after it starts."
                        required
                        className={FIELD}
                        minDate={todayInLagos()}
                        field={formik.getFieldProps("effectiveDate")}
                        meta={formik.getFieldMeta("effectiveDate")}
                        helpers={formik.getFieldHelpers("effectiveDate")}
                    />
                )}
                <CheckboxGroupField
                    label="Applicable Staff Types"
                    hint={
                        staffTypes.isPending
                            ? "Loading staff types…"
                            : staffTypes.hint
                    }
                    required
                    className="gap-1"
                    columns={2}
                    size="lg"
                    options={staffTypes.options}
                    field={formik.getFieldProps("staffTypeIds")}
                    meta={formik.getFieldMeta("staffTypeIds")}
                    helpers={formik.getFieldHelpers("staffTypeIds")}
                />
            </div>
        </DialogForm>
    );
}
