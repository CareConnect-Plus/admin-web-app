"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { ACCOUNT_NUMBER_LENGTH } from "@/features/staff/stubs/catalog";
import type { BankAccount } from "@/features/staff/stubs/staff";

export type BankDetailsValues = {
    bankName: string | null;
    accountNumber: string;
};

export type Lookup =
    | { kind: "idle" }
    | { kind: "loading" }
    | { kind: "found"; accountName: string };

const schema = Yup.object({
    bankName: Yup.string().nullable().required("Choose the bank"),
    accountNumber: Yup.string()
        .trim()
        .required("Enter the account number")
        .matches(
            new RegExp(`^\\d{${ACCOUNT_NUMBER_LENGTH}}$`),
            `Enter the ${ACCOUNT_NUMBER_LENGTH} digit account number`,
        ),
});

/**
 * Add or edit bank details: bank and account number. Once both are valid the
 * account name is looked up (STUB: resolves to `holderName` until the bank
 * lookup endpoint exists) and shown for the admin to confirm. Saving needs a
 * resolved name. `onSave` runs the (stubbed) request; reject to keep it open.
 */
export function useBankDetailsController({
    initial,
    holderName,
    onSave,
}: {
    initial: BankAccount | null;
    holderName: string;
    onSave: (account: BankAccount) => Promise<void>;
}) {
    // The last resolved account, keyed by "bank|number", so the lookup state
    // is derived from the current values and never goes stale.
    const [resolved, setResolved] = React.useState<{
        key: string;
        accountName: string;
    } | null>(
        initial
            ? {
                  key: `${initial.bankName}|${initial.accountNumber}`,
                  accountName: initial.accountName,
              }
            : null,
    );
    const [submitError, setSubmitError] = React.useState<{
        key: string;
        message: string;
    } | null>(null);

    const formik = useFormik<BankDetailsValues>({
        initialValues: {
            bankName: initial?.bankName ?? null,
            accountNumber: initial?.accountNumber ?? "",
        },
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: values => {
            const key = `${values.bankName}|${values.accountNumber.trim()}`;
            if (resolved?.key !== key) {
                setSubmitError({
                    key,
                    message: "Wait while we confirm the account name",
                });
                return;
            }
            return onSave({
                bankName: values.bankName ?? "",
                accountNumber: values.accountNumber.trim(),
                accountName: resolved.accountName,
                verified: true, // STUB: the lookup verifies the account
            });
        },
    });

    const { bankName, accountNumber } = formik.values;
    const ready =
        bankName !== null &&
        new RegExp(`^\\d{${ACCOUNT_NUMBER_LENGTH}}$`).test(accountNumber);

    const key = `${bankName}|${accountNumber.trim()}`;
    const lookup: Lookup = !ready
        ? { kind: "idle" }
        : resolved?.key === key
          ? { kind: "found", accountName: resolved.accountName }
          : { kind: "loading" };

    React.useEffect(() => {
        if (!ready || resolved?.key === key) return;
        // STUB: becomes the account name lookup request.
        const timer = setTimeout(
            () => setResolved({ key, accountName: holderName }),
            500,
        );
        return () => clearTimeout(timer);
    }, [ready, key, resolved, holderName]);

    return {
        formik,
        isLoading: formik.isSubmitting,
        lookup,
        lookupError: submitError?.key === key ? submitError.message : null,
        reset: () => {
            formik.resetForm();
            setSubmitError(null);
        },
    };
}
