import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { PaymentFacts } from "@/features/tenants/safety";

/*
 * Payments that were sent and have no answer (spec 0029 AC-17), by tenant id.
 * Each is kept from just before it is sent, so leaving the page meanwhile
 * does not lose it.
 * They outlive the dialog and the page, and signing out, so nobody at this
 * portal records one twice by accident. Dates and ids only, never the note.
 */

/** Each holds what the tenant looked like just before the payment was sent. */
type PaymentsState = { unconfirmed: Record<string, PaymentFacts> };

const initialState: PaymentsState = { unconfirmed: {} };

const paymentsSlice = createSlice({
    name: "payments",
    initialState,
    reducers: {
        paymentSent(
            state,
            {
                payload: { tenantId, before },
            }: PayloadAction<{ tenantId: string; before: PaymentFacts }>,
        ) {
            // A second lost answer keeps the first: that one may count too.
            state.unconfirmed[tenantId] ??= before;
        },
        /** Recorded, or refused with no earlier one still open. */
        paymentSettled(state, { payload }: PayloadAction<string>) {
            delete state.unconfirmed[payload];
        },
    },
    selectors: {
        selectUnconfirmedPayment: (state, tenantId: string) =>
            state.unconfirmed[tenantId] ?? null,
    },
});

export const { paymentSent, paymentSettled } = paymentsSlice.actions;
export const { selectUnconfirmedPayment } = paymentsSlice.selectors;
export default paymentsSlice.reducer;
