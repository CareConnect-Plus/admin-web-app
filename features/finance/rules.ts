import * as Yup from "yup";

/*
 * The limits and sums Finance's forms keep (spec 0010). The API docs give only
 * the 10 digit account number and the 100% total. The rest are ours, until the
 * backend confirms its own.
 */

/** ASSUMED: every reason and note. */
export const REASON = { min: 10, max: 500 };
/** ASSUMED: the bank's name, and the name on the account. */
export const BANK_TEXT_MAX = 100;
/** ASSUMED: */
export const PAY_BAND_NAME_MAX = 60;
/** ASSUMED: */
export const DEDUCTION_NAME_MAX = 40;
/** ASSUMED: */
export const SERVICE_NAME_MAX = 100;

export const LIST_SIZE = 10;
export const PAYOUT_LIST_SIZE = 9;
/** The API's export stops here (API docs). */
export const EXPORT_MAX_ROWS = 10_000;
/** A collection moved to an invoice is due this many days from today. */
export const CONVERT_DUE_DAYS = 7;

/** Suggested while a service is typed. Any other name is fine too. */
export const SERVICE_SUGGESTIONS = [
    "Post-discharge care",
    "Care visits",
    "Night care",
    "Physiotherapy session",
] as const;

/** Above 0, with optional thousands commas and at most 2 decimals. */
const AMOUNT = /^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/;

/** "2,500.50" as 2500.5, or null when it is not an amount above 0. */
export const parseAmount = (text: string | undefined): number | null => {
    const value = (text ?? "").trim();
    const amount = AMOUNT.test(value) ? Number(value.replace(/,/g, "")) : 0;
    return amount > 0 ? amount : null;
};

/** A saved number as the text a field starts with. Empty when missing. */
export const amountText = (value: number | null | undefined) =>
    value === null || value === undefined ? "" : String(value);

export const amountRule = (
    required: string,
    invalid = "Enter an amount above 0, such as 2500 or 2,500.00",
) =>
    Yup.string()
        .trim()
        .required(required)
        .test(
            "amount",
            invalid,
            value => !value || parseAmount(value) !== null,
        );

export const reasonRule = (required: string) =>
    Yup.string()
        .trim()
        .required(required)
        .min(REASON.min, `Write at least ${REASON.min} characters`)
        .max(REASON.max, `Use ${REASON.max} characters or fewer`);

const hundredths = (value: number) => Math.round(value * 100);

/** Both have at most 2 decimals, so whole numbers keep 1.005 exact. */
export const lineAmount = (quantity: number, unitPrice: number) =>
    Math.round((hundredths(quantity) * hundredths(unitPrice)) / 100) / 100;
export const sumAmounts = (amounts: readonly number[]) =>
    amounts.reduce((total, amount) => total + hundredths(amount), 0) / 100;
