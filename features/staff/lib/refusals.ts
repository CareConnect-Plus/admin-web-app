/*
 * The refusals a form shows (spec 0012). `refusedBy` turns each code into its
 * message, and the message leads back to the field it belongs to.
 */
type Refusal<Field extends string> = { field: Field; message: string };
type Refusals<Field extends string> = Record<string, Refusal<Field>>;

export const STAFF_REFUSALS = {
    EMAIL_IN_USE: {
        field: "email",
        message: "Someone already uses this email address.",
    },
    EMAIL_LOCKED: {
        field: "email",
        message: "The email cannot change after someone is added.",
    },
    ROLE_LOCKED: {
        field: "role",
        message: "The role cannot change after someone is added.",
    },
    STAFF_TYPE_NOT_FOUND: {
        field: "staffTypeId",
        message: "This staff type is no longer available. Choose another.",
    },
    PAY_BAND_NOT_FOUND: {
        field: "payBandId",
        message: "This pay band is no longer available. Choose another.",
    },
    PAY_BAND_NOT_ALLOWED: {
        field: "payBandId",
        message: "This staff type does not allow this pay band.",
    },
    SUPERVISOR_NOT_FOUND: {
        field: "supervisorId",
        message: "This supervisor is no longer available. Choose another.",
    },
} as const satisfies Refusals<string>;

export const STAFF_TYPE_REFUSALS = {
    NAME_IN_USE: {
        field: "name",
        message: "Another staff type already has this name.",
    },
} as const satisfies Refusals<string>;

export const ACTIVE_VISIT = {
    ACTIVE_VISIT:
        "They are on a visit right now. Wait for it to end, or give it to someone else, then try again.",
};
export const NO_BANK_ACCOUNT = {
    NO_BANK_ACCOUNT:
        "This carer no longer has a bank account, so the payout frequency was not changed.",
};

/** The code to message map `refusedBy` takes. */
export const messagesOf = (refusals: Refusals<string>) =>
    Object.fromEntries(
        Object.entries(refusals).map(([code, { message }]) => [code, message]),
    );

/** The field a message belongs to, or null when it is the server's own. */
export const fieldOf = <Field extends string>(
    refusals: Refusals<Field>,
    message: string,
): Field | null =>
    Object.values(refusals).find(refusal => refusal.message === message)
        ?.field ?? null;
