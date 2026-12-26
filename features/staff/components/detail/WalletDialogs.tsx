"use client";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useBankDetailsController } from "@/features/staff/hooks/useBankDetailsController";
import {
    usePayoutConfigController,
    type PayoutConfigInput,
} from "@/features/staff/hooks/usePayoutConfigController";
import {
    ACCOUNT_NUMBER_LENGTH,
    BANKS,
    PAYOUT_DAYS,
    PAYOUT_FREQUENCIES,
} from "@/features/staff/stubs/catalog";
import type { BankAccount, PayoutConfig } from "@/features/staff/stubs/staff";
import { toIsoDate } from "@/lib/format";

const toOptions = (values: readonly string[]) =>
    values.map(value => ({ value, label: value }));

/** Add Bank Details and Edit Bank Details (spec 0012). Closes once `onSave` resolves. */
export function BankDetailsDialog({
    open,
    onOpenChange,
    initial,
    holderName,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initial: BankAccount | null;
    holderName: string;
    onSave: (account: BankAccount) => Promise<void>;
}) {
    const editing = initial !== null;
    const { formik, isLoading, lookup, lookupError, reset } =
        useBankDetailsController({
            initial,
            holderName,
            onSave: async account => {
                await onSave(account);
                onOpenChange(false);
                reset();
            },
        });

    const close = () => {
        onOpenChange(false);
        reset();
    };

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                if (next) onOpenChange(true);
                else close();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {editing ? "Edit Bank Details" : "Add Bank Details"}
                    </DialogTitle>
                    <DialogDescription>
                        {editing
                            ? "Update a carer’s bank account information for payouts."
                            : "Add a carer’s bank account information for payouts."}
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
                    <SelectField
                        label="Bank Name"
                        placeholder="Select your bank"
                        required
                        options={toOptions(BANKS)}
                        field={formik.getFieldProps("bankName")}
                        meta={formik.getFieldMeta("bankName")}
                        helpers={formik.getFieldHelpers("bankName")}
                    />
                    <TextField
                        label="Account number"
                        placeholder="e.g, 1234567890"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={ACCOUNT_NUMBER_LENGTH}
                        required
                        field={formik.getFieldProps("accountNumber")}
                        meta={formik.getFieldMeta("accountNumber")}
                    />
                    <div aria-live="polite">
                        {lookup.kind === "loading" && (
                            <p className="text-muted-foreground flex items-center gap-2 text-sm">
                                <Spinner className="size-4" />
                                Confirming account name
                            </p>
                        )}
                        {lookup.kind === "found" && (
                            <div className="border-success-border flex flex-col gap-0.5 rounded-md border-2 px-3.5 py-2">
                                <span className="text-muted-foreground text-xs">
                                    Account name
                                </span>
                                <span className="text-foreground text-sm font-semibold">
                                    {lookup.accountName}
                                </span>
                            </div>
                        )}
                        {lookupError && lookup.kind !== "found" && (
                            <p className="text-danger text-sm">{lookupError}</p>
                        )}
                    </div>
                    <DialogFooter className="grid grid-cols-2 pt-4 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            disabled={isLoading}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <SubmitButton
                            formik={formik}
                            loading={isLoading}
                            size="lg"
                        >
                            {editing ? "Save Changes" : "Save Bank Details"}
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}

/** Setup and Edit Payout Configuration (spec 0012). Closes once `onSave` resolves. */
export function PayoutConfigDialog({
    open,
    onOpenChange,
    initial,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initial: PayoutConfig | null;
    onSave: (input: PayoutConfigInput) => Promise<void>;
}) {
    const editing = initial !== null;
    const { formik, isLoading } = usePayoutConfigController({
        initialValues: {
            frequency: initial?.frequency ?? null,
            day: initial?.day ?? null,
            effectiveFrom: initial?.effectiveFrom ?? toIsoDate(new Date()),
        },
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
            formik.resetForm();
        },
    });

    const close = () => {
        onOpenChange(false);
        formik.resetForm();
    };

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                if (next) onOpenChange(true);
                else close();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {editing
                            ? "Edit Payout Configuration"
                            : "Setup Payout Configuration"}
                    </DialogTitle>
                    <DialogDescription>
                        Update how and when a carer receives their earnings.
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
                    <SelectField
                        label="Payout Frequency"
                        placeholder="Select frequency"
                        required
                        options={toOptions(PAYOUT_FREQUENCIES)}
                        field={formik.getFieldProps("frequency")}
                        meta={formik.getFieldMeta("frequency")}
                        helpers={formik.getFieldHelpers("frequency")}
                    />
                    <SelectField
                        label="Payout Day"
                        placeholder="Select day"
                        required
                        options={toOptions(PAYOUT_DAYS)}
                        field={formik.getFieldProps("day")}
                        meta={formik.getFieldMeta("day")}
                        helpers={formik.getFieldHelpers("day")}
                    />
                    <DateField
                        label="Effective From"
                        required
                        field={formik.getFieldProps("effectiveFrom")}
                        meta={formik.getFieldMeta("effectiveFrom")}
                        helpers={formik.getFieldHelpers("effectiveFrom")}
                    />
                    <DialogFooter className="grid grid-cols-2 pt-4 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            disabled={isLoading}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <SubmitButton
                            formik={formik}
                            loading={isLoading}
                            size="lg"
                        >
                            Save Changes
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
