import { describe, expect, it } from "vitest";

import reducer, {
    paymentSettled,
    paymentSent,
    selectUnconfirmedPayment,
} from "@/features/tenants/reducer/paymentsSlice";
import type { PaymentFacts } from "@/features/tenants/safety";

// covers: spec 0029 AC-17 (what is remembered about a payment with no answer)

const facts = (renewalDate: string): PaymentFacts => ({
    renewalDate,
    lastPaymentOn: null,
    billingCycle: "MONTHLY",
    newestEventId: null,
    deactivated: false,
});
const january = facts("2027-01-28");
const february = facts("2027-02-28");

const after = (...actions: Parameters<typeof reducer>[1][]) => ({
    payments: actions.reduce(reducer, reducer(undefined, { type: "start" })),
});
const lost = (tenantId: string, before: PaymentFacts) =>
    paymentSent({ tenantId, before });

describe("paymentsSlice", () => {
    it("remembers nothing for a tenant with no lost payment", () => {
        expect(selectUnconfirmedPayment(after(), "a")).toBeNull();
    });

    it("blocks only the tenant whose payment was lost", () => {
        const state = after(lost("a", january));
        expect(selectUnconfirmedPayment(state, "a")).toEqual(january);
        expect(selectUnconfirmedPayment(state, "b")).toBeNull();
    });

    it("keeps the first of two lost payments to compare with", () => {
        const state = after(lost("a", january), lost("a", february));
        expect(selectUnconfirmedPayment(state, "a")).toEqual(january);
    });

    it("forgets only the tenant whose payment went through", () => {
        const state = after(
            lost("a", january),
            lost("b", february),
            paymentSettled("a"),
        );
        expect(selectUnconfirmedPayment(state, "a")).toBeNull();
        expect(selectUnconfirmedPayment(state, "b")).toEqual(february);
    });
});
