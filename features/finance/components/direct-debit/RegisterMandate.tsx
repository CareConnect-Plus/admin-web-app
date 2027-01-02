"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { patientOptions } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import {
    askAgain,
    financeMutations,
} from "@/features/finance/api/financeQueries";
import { MaybeSaved } from "@/features/finance/components/FinanceKit";
import { FREQUENCY } from "@/features/finance/components/financeStatus";
import { useRegisterMandateController } from "@/features/finance/hooks/useMandateControllers";
import { refusedBy } from "@/features/finance/lib/act";
import { todayInLagos } from "@/features/finance/lib/days";
import { BANK_TEXT_MAX } from "@/features/finance/rules";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { optionsOf } from "@/features/patients/patientLabels";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";

/** Register Mandate, and its window (spec 0010 AC-17). */
export function RegisterMandate() {
    const [open, setOpen] = React.useState(false);
    return (
        <>
            <Button variant="secondary" size="lg" onClick={() => setOpen(true)}>
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Register Mandate
            </Button>
            <FormDialog
                open={open}
                onOpenChange={setOpen}
                title="Register Mandate"
                description="Record a patient's direct debit. It stays pending until you confirm that the bank approved it."
                className="max-h-[90dvh] overflow-y-auto sm:max-w-[614px]"
            >
                <RegisterForm onDone={() => setOpen(false)} />
            </FormDialog>
        </>
    );
}

function RegisterForm({ onDone }: { onDone: () => void }) {
    const queryClient = useQueryClient();
    const patients = useQuery(pickersQueries.options("patients"));
    const registering = useMutation(
        financeMutations.registerMandate(queryClient),
    );
    const [lost, setLost] = React.useState(false);
    const formik = useRegisterMandateController({
        onSave: async input => {
            setLost(false);
            const result = await sendOnce(
                () =>
                    refusedBy(
                        {
                            MANDATE_EXISTS:
                                "This patient already has a mandate. Cancel it before you register another.",
                        },
                        () => registering.mutateAsync(input),
                    ),
                () => askAgain(queryClient, "mandates"),
                { money: true, onLost: () => setLost(true) },
            );
            if (result === "saved") {
                notify.success(
                    "Mandate registered",
                    "Activate it once the bank approves it.",
                );
                onDone();
            }
            return result;
        },
    });

    return (
        <DialogForm
            formik={formik}
            submitLabel="Register Mandate"
            blocked={null}
        >
            {lost && (
                <MaybeSaved what="This mandate" href="/finance/direct-debit" />
            )}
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
            <TextField
                label="Amount"
                prefix="₦"
                inputMode="decimal"
                placeholder="45,000"
                required
                field={formik.getFieldProps("amount")}
                meta={formik.getFieldMeta("amount")}
            />
            <RadioGroupField
                label="How often"
                required
                columns={2}
                options={optionsOf(FREQUENCY)}
                field={formik.getFieldProps("frequency")}
                meta={formik.getFieldMeta("frequency")}
                helpers={formik.getFieldHelpers("frequency")}
            />
            <TextField
                label="Bank Name"
                required
                maxLength={BANK_TEXT_MAX}
                autoComplete="off"
                field={formik.getFieldProps("bankName")}
                meta={formik.getFieldMeta("bankName")}
            />
            <TextField
                label="Account Name"
                required
                maxLength={BANK_TEXT_MAX}
                autoComplete="off"
                field={formik.getFieldProps("accountName")}
                meta={formik.getFieldMeta("accountName")}
            />
            <TextField
                label="Account Number"
                hint="10 digits. Only the last 4 are kept."
                inputMode="numeric"
                required
                maxLength={10}
                autoComplete="off"
                field={formik.getFieldProps("accountNumber")}
                meta={formik.getFieldMeta("accountNumber")}
            />
            <DateField
                label="First Debit Date"
                required
                minDate={todayInLagos()}
                field={formik.getFieldProps("firstDebitOn")}
                meta={formik.getFieldMeta("firstDebitOn")}
                helpers={formik.getFieldHelpers("firstDebitOn")}
            />
        </DialogForm>
    );
}
