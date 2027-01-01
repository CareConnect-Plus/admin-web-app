import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { PaymentFacts } from "@/features/tenants/safety";

/*
 * Payments that were sent and never answered (spec 0029 AC-17), by tenant id.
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
        paymentUnanswered(
            state,
            {
                payload: { tenantId, before },
            }: PayloadAction<{ tenantId: string; before: PaymentFacts }>,
        ) {
            // A second lost answer keeps the first: that one may count too.
            state.unconfirmed[tenantId] ??= before;
        },
        paymentConfirmed(state, { payload }: PayloadAction<string>) {
            delete state.unconfirmed[payload];
        },
    },
    selectors: {
        selectUnconfirmedPayment: (state, tenantId: string) =>
            state.unconfirmed[tenantId] ?? null,
    },
});

export const { paymentUnanswered, paymentConfirmed } = paymentsSlice.actions;
export const { selectUnconfirmedPayment } = paymentsSlice.selectors;
export default paymentsSlice.reducer;
